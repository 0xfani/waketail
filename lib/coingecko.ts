import {
  HISTORY_DAYS,
  LONG_TAIL_FILTER,
  solanaMintFrom,
  type CoinGeckoMarketChartRaw,
  type CoinGeckoMarketItem,
  type HistoryPoint,
  type HistoricalSeries,
} from '@/types/radar';
import { isRwaLike } from '@/lib/rwa';

const REQUEST_TIMEOUT_MS = 20_000;
const DEMO_REQUEST_DELAY_MS = 2_100;
const PLATFORM_LIST_TTL_MS = 24 * 60 * 60 * 1_000;
let platformListCache: { expiresAt: number; items: Array<{ id: string; platforms?: Record<string, string> }> } | null = null;

export class CoinGeckoError extends Error {
  constructor(message: string, readonly status = 502, readonly endpoint = '') {
    super(message);
    this.name = 'CoinGeckoError';
  }
}

function configuration() {
  const baseUrl = process.env.COINGECKO_BASE_URL?.trim().replace(/\/+$/, '');
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  if (!baseUrl) throw new CoinGeckoError('COINGECKO_BASE_URL is not configured.', 500);
  if (!apiKey) throw new CoinGeckoError('COINGECKO_API_KEY is not configured.', 500);

  const headers: Record<string, string> = { accept: 'application/json' };
  const host = new URL(baseUrl).hostname.toLowerCase();
  if (host === 'pro-api.coingecko.com' || host.endsWith('.pro-api.coingecko.com')) {
    headers['x-cg-pro-api-key'] = apiKey;
  } else if (host === 'api.coingecko.com' || host.endsWith('.api.coingecko.com')) {
    headers['x-cg-demo-api-key'] = apiKey;
  } else {
    throw new CoinGeckoError('COINGECKO_BASE_URL must use a supported CoinGecko API host.', 500);
  }
  return { baseUrl, headers, demo: host.includes('api.coingecko.com') && !host.includes('pro-api') };
}

async function request<T>(path: string, params: Record<string, string>, useNextCache = true): Promise<T> {
  const { baseUrl, headers } = configuration();
  const url = new URL(`${baseUrl}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      ...(useNextCache ? { cache: 'force-cache' as const, next: { revalidate: 300 } } : { cache: 'no-store' as const }),
    });
  } catch {
    throw new CoinGeckoError('CoinGecko request failed or timed out.', 502, path);
  }
  if (!response.ok) {
    // Do not include the upstream body: it may echo request metadata.
    const message = response.status === 429
      ? 'CoinGecko rate limit reached; retry after the cache window.'
      : `CoinGecko returned HTTP ${response.status}.`;
    throw new CoinGeckoError(message, response.status === 429 ? 429 : 502, path);
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new CoinGeckoError('CoinGecko returned invalid JSON.', 502, path);
  }
}

function dailySeries(raw: CoinGeckoMarketChartRaw): HistoricalSeries {
  const priceByDay = new Map<number, number>();
  for (const [timestamp, price] of raw.prices) {
    const day = Math.floor(timestamp / 86_400_000) * 86_400_000;
    priceByDay.set(day, price); // last price point for the day wins
  }
  const volumeByDay = new Map<number, number>();
  for (const [timestamp, volume] of raw.total_volumes) {
    const day = Math.floor(timestamp / 86_400_000) * 86_400_000;
    // CoinGecko `total_volumes` is a rolling 24h figure per sample: hourly on the
    // 90d Pro window, daily on the Demo window. The last sample of a day is the
    // day's 24h volume, so it must overwrite — never sum — or baselines inflate 24×.
    volumeByDay.set(day, volume);
  }
  const days = [...new Set([...priceByDay.keys(), ...volumeByDay.keys()])].sort((a, b) => a - b);
  const points: HistoryPoint[] = days.map((t) => ({
    t,
    date: new Date(t).toISOString().slice(0, 10),
    price: priceByDay.get(t) ?? 0,
    volume: volumeByDay.get(t) ?? 0,
  }));
  return {
    points,
    from: points[0]?.t ?? 0,
    to: points.at(-1)?.t ?? 0,
    dayCount: points.length,
  };
}

async function pause(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export interface TokenHistoryResult {
  coin: CoinGeckoMarketItem;
  contractAddress: string | null;
  isRwa: boolean;
  history: HistoricalSeries;
}

export interface RadarFetchResult {
  candidates: TokenHistoryResult[];
  screenedCount: number;
  warnings: string[];
}

/** Fetch candidate markets then request 90d histories in rate-safe batches. */
export async function fetchSolanaRadar(): Promise<RadarFetchResult> {
  const markets = await request<CoinGeckoMarketItem[]>('/coins/markets', {
    vs_currency: 'usd',
    category: LONG_TAIL_FILTER.category,
    order: 'volume_desc',
    per_page: '250',
    page: '1',
    sparkline: 'false',
    price_change_percentage: '24h',
  });
  const ranked = markets
    .filter((coin) => {
      const cap = coin.market_cap ?? 0;
      return cap >= LONG_TAIL_FILTER.minMarketCap
        && cap <= LONG_TAIL_FILTER.maxMarketCap
        && (coin.total_volume ?? 0) >= LONG_TAIL_FILTER.minVolume24h;
    })
    .map((coin) => ({ coin, isRwa: isRwaLike({ id: coin.id, name: coin.name, symbol: coin.symbol }) }))
    .sort((a, b) => (b.coin.total_volume ?? 0) - (a.coin.total_volume ?? 0));

  // Reserve ~20% of the scan for tokenised equities so the UI's "Include RWA/Stocks"
  // toggle has something to reveal, while real micro-caps still own the default feed.
  const target = LONG_TAIL_FILTER.candidateLimit;
  const rwaPool = ranked.filter((entry) => entry.isRwa);
  const tokenPool = ranked.filter((entry) => !entry.isRwa);
  const rwaQuota = Math.min(rwaPool.length, Math.round(target * 0.2));
  const screened = [...tokenPool.slice(0, target - rwaQuota), ...rwaPool.slice(0, rwaQuota)];
  if (screened.length < target) {
    const used = new Set(screened.map((entry) => entry.coin.id));
    screened.push(
      ...[...tokenPool, ...rwaPool]
        .filter((entry) => !used.has(entry.coin.id))
        .slice(0, target - screened.length),
    );
  }
  screened.sort((a, b) => (b.coin.total_volume ?? 0) - (a.coin.total_volume ?? 0));

  const warnings: string[] = [];
  const platformsById = new Map<string, Record<string, string>>();
  try {
    if (!platformListCache || platformListCache.expiresAt <= Date.now()) {
      const items = await request<Array<{ id: string; platforms?: Record<string, string> }>>('/coins/list', { include_platform: 'true' }, false);
      platformListCache = { items, expiresAt: Date.now() + PLATFORM_LIST_TTL_MS };
    }
    for (const coin of platformListCache.items) platformsById.set(coin.id, coin.platforms ?? {});
  } catch (error) {
    warnings.push(`Contract metadata unavailable: ${error instanceof Error ? error.message : 'request failed'}`);
  }

  const { demo } = configuration();
  const results: TokenHistoryResult[] = [];
  const batchSize = demo ? 1 : LONG_TAIL_FILTER.concurrency;
  for (let start = 0; start < screened.length; start += batchSize) {
    const batch = screened.slice(start, start + batchSize);
    const settled = await Promise.allSettled(batch.map(async ({ coin, isRwa }) => {
      const raw = await request<CoinGeckoMarketChartRaw>(`/coins/${encodeURIComponent(coin.id)}/market_chart`, {
        vs_currency: 'usd',
        days: String(HISTORY_DAYS),
      });
      return {
        coin,
        isRwa,
        contractAddress: solanaMintFrom(coin.platforms ?? platformsById.get(coin.id)),
        history: dailySeries(raw),
      } satisfies TokenHistoryResult;
    }));
    settled.forEach((result, index) => {
      if (result.status === 'fulfilled') results.push(result.value);
      else warnings.push(`History unavailable for ${batch[index].coin.id}: ${result.reason instanceof Error ? result.reason.message : 'request failed'}`);
    });
    if (start + batchSize < screened.length) await pause(demo ? DEMO_REQUEST_DELAY_MS : 250);
  }
  return { candidates: results, screenedCount: screened.length, warnings };
}
