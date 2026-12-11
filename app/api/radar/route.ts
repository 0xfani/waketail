import { z } from 'zod';
import { fetchSolanaRadar, CoinGeckoError } from '@/lib/coingecko';
import { scoreToken, tokenLinks } from '@/lib/scoring';
import { LONG_TAIL_FILTER, type RadarResponse, type RadarToken } from '@/types/radar';

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(LONG_TAIL_FILTER.candidateLimit).default(LONG_TAIL_FILTER.candidateLimit),
  filter: z.enum(['all', 'silent', 'lp', 'trap']).default('all'),
});

const radarResponseSchema = z.object({
  ok: z.boolean(),
  meta: z.object({ source: z.enum(['coingecko', 'coingecko-pro']), fetchedAt: z.string().datetime(), revalidateSeconds: z.number().int(),
    filter: z.object({ category: z.string(), minMarketCap: z.number(), maxMarketCap: z.number(), minVolume24h: z.number(), candidateLimit: z.number(), concurrency: z.number() }),
    screenedCount: z.number().int(), scoredCount: z.number().int(), warnings: z.array(z.string()) }),
  tokens: z.array(z.object({ id: z.string(), symbol: z.string(), name: z.string(), isRwa: z.boolean(), contractAddress: z.string().nullable(), score: z.object({ awakening: z.object({ total: z.number() }), signals: z.array(z.string()) }) }).passthrough()),
  error: z.string().optional(),
});

export async function GET(request: Request) {
  const parsedQuery = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsedQuery.success) return Response.json({ ok: false, error: 'Invalid radar query.', details: parsedQuery.error.flatten() }, { status: 400 });
  try {
    const { candidates, screenedCount, warnings } = await fetchSolanaRadar();
    const tokens: RadarToken[] = candidates.map(({ coin, contractAddress, isRwa, history }) => {
      const score = scoreToken({ history, volume24h: coin.total_volume ?? 0, marketCap: coin.market_cap ?? 0,
        priceChange24hPct: coin.price_change_percentage_24h ?? coin.price_change_percentage_24h_in_currency ?? 0 });
      return { id: coin.id, symbol: coin.symbol, name: coin.name, image: coin.image ?? null, contractAddress, isRwa,
        price: coin.current_price ?? 0, marketCap: coin.market_cap ?? 0, volume24h: coin.total_volume ?? 0,
        score, history, aiBrief: null, links: tokenLinks(contractAddress, coin.symbol) };
    }).sort((a, b) => b.score.awakening.total - a.score.awakening.total);
    const { limit, filter } = parsedQuery.data;
    const filtered = tokens.filter((token) => filter === 'all'
      || (filter === 'silent' && token.score.signals.includes('SILENT_ACCUMULATION'))
      || (filter === 'lp' && token.score.signals.includes('HIGH_LP_YIELD_OPPORTUNITY'))
      || (filter === 'trap' && token.score.signals.includes('HIGH_SLIPPAGE_CHURN_RISK'))).slice(0, limit);
    const source = process.env.COINGECKO_BASE_URL?.includes('pro-api.coingecko.com') ? 'coingecko-pro' : 'coingecko';
    const body: RadarResponse = {
      ok: true,
      meta: { source, fetchedAt: new Date().toISOString(), revalidateSeconds: 300, filter: LONG_TAIL_FILTER,
        screenedCount, scoredCount: candidates.length,
        warnings: [...warnings, ...candidates.flatMap(({ coin, history }) => history.dayCount < 85 ? [`${coin.id}: only ${history.dayCount} history days`] : [])] },
      tokens: filtered,
    };
    if (!radarResponseSchema.safeParse(body).success) return Response.json({ ok: false, error: 'Radar response validation failed.' }, { status: 502 });
    return Response.json(body, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60' } });
  } catch (error) {
    const status = error instanceof CoinGeckoError && error.status === 429 ? 503 : 502;
    const message = error instanceof Error ? error.message : 'Unable to load CoinGecko radar data.';
    return Response.json({ ok: false, error: message, tokens: [], meta: { source: process.env.COINGECKO_BASE_URL?.includes('pro-api.coingecko.com') ? 'coingecko-pro' : 'coingecko', fetchedAt: new Date().toISOString(), revalidateSeconds: 300, filter: LONG_TAIL_FILTER, screenedCount: 0, scoredCount: 0, warnings: [] } }, { status });
  }
}
