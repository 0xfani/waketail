import { z } from 'zod';
import type { AiBrief, AiBriefPromptInput } from '@/types/radar';

const inputSchema = z.object({
  tokenId: z.string().min(1).max(100), name: z.string().min(1).max(100), symbol: z.string().min(1).max(20),
  marketCapUsd: z.number().nonnegative(), volume24hUsd: z.number().nonnegative(), breakoutRatio: z.number().nonnegative().nullable(),
  priceChange24hPct: z.number().finite(), awakeningScore: z.number().min(0).max(100),
  signals: z.array(z.enum(['SILENT_ACCUMULATION', 'HIGH_LP_YIELD_OPPORTUNITY', 'HIGH_SLIPPAGE_CHURN_RISK', 'WATCHLIST', 'INSUFFICIENT_DATA'])).max(5),
});

function deterministicBrief(data: AiBriefPromptInput): string {
  const ratio = data.breakoutRatio;
  const move = data.priceChange24hPct;
  const pct = `${move > 0 ? "+" : ""}${move.toFixed(1)}%`;
  const ticker = data.symbol.toUpperCase();
  if (data.signals.includes('HIGH_SLIPPAGE_CHURN_RISK')) return `${ticker} shows elevated churn risk: 24h turnover is ${(data.volume24hUsd / Math.max(data.marketCapUsd, 1) * 100).toFixed(1)}% of market cap while price moved ${pct}. Treat execution and slippage risk as high; this volume spike is not a clean accumulation signal.`;
  if (ratio !== null && ratio >= 2.5 && Math.abs(move) <= 15) return `${ticker} volume is ${ratio.toFixed(1)}× its 90-day baseline while price is only ${Math.abs(move).toFixed(1)}% ${move >= 0 ? "higher" : "lower"}, consistent with quiet accumulation rather than a confirmed breakout. Awakening score ${data.awakeningScore.toFixed(0)}/100; verify liquidity and contract risk before acting.`;
  if (ratio !== null && ratio >= 2.5) return `${ticker} volume is ${ratio.toFixed(1)}× its 90-day baseline, but price has already moved ${pct}; momentum may be getting crowded. Score ${data.awakeningScore.toFixed(0)}/100 is quantitative context, not a buy signal.`;
  if (ratio !== null) return `${ticker} trades at ${ratio.toFixed(1)}× its 90-day volume baseline with a ${pct} 24h price move, showing no strong volume-awakening confirmation yet. Monitor for sustained turnover before treating it as an accumulation setup.`;
  return `${ticker} has insufficient historical volume to calculate a reliable breakout ratio; its ${pct} 24h move alone is not evidence of accumulation. Treat score ${data.awakeningScore.toFixed(0)}/100 as provisional until history is available.`;
}

function llmEndpoint(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  return /\/chat\/completions$/i.test(normalized) ? normalized : `${normalized}/chat/completions`;
}

async function generateWithLlm(data: AiBriefPromptInput, apiKey: string, baseUrl: string, model: string): Promise<string> {
  const response = await fetch(llmEndpoint(baseUrl), {
    method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, temperature: 0.2, max_tokens: 120, messages: [
      { role: 'system', content: 'Write at most two short sentences in a cautious professional on-chain analyst voice. Explain volume versus price behavior using only supplied facts. Never make a price prediction or recommend buying.' },
      { role: 'user', content: JSON.stringify(data) },
    ] }), signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`LLM endpoint returned HTTP ${response.status}.`);
  const payload: unknown = await response.json();
  const parsed = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })) }).safeParse(payload);
  const text = parsed.success ? parsed.data.choices[0]?.message.content.trim() : '';
  if (!text) throw new Error('LLM endpoint returned no brief text.');
  return text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
}

export async function POST(request: Request) {
  let json: unknown;
  try { json = await request.json(); } catch { return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 }); }
  const parsed = inputSchema.safeParse(json);
  if (!parsed.success) return Response.json({ error: 'Invalid brief input.', details: parsed.error.flatten() }, { status: 400 });
  const input = parsed.data;
  const apiKey = process.env.LLM_API_KEY?.trim();
  const baseUrl = process.env.LLM_BASE_URL?.trim();
  const model = process.env.LLM_MODEL?.trim() || 'deepseek-v4.1-flash-1017:free';
  let text: string;
  let usedModel = 'rule-based';
  let error: string | undefined;
  if (apiKey && baseUrl) {
    try { text = await generateWithLlm(input, apiKey, baseUrl, model); usedModel = model; }
    catch (cause) { text = deterministicBrief(input); error = cause instanceof Error ? cause.message : 'LLM request failed.'; }
  } else text = deterministicBrief(input);
  const brief: AiBrief = { text, model: usedModel, generatedAt: new Date().toISOString(), cached: false, ...(error ? { error } : {}) };
  return Response.json({ ok: true, tokenId: input.tokenId, brief }, { headers: { 'Cache-Control': 'no-store' } });
}
