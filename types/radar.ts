/**
 * Waketail — Core domain types
 * ---------------------------------------------------------------------------
 * Everything downstream (CoinGecko client, scoring engine, /api/radar route,
 * radar cards, charts, AI brief box) is typed from this single module.
 *
 * Layer 1 : raw CoinGecko Analyst API payloads   (/coins/markets, /market_chart)
 * Layer 2 : derived quant metrics (90d history, breakout ratio, turnover)
 * Layer 3 : scoring + risk flags (Dormant Awakening Score, Liquidity Trap)
 * Layer 4 : AI brief + final API response consumed by the UI
 *
 * No mock/dummy data lives here — only shapes, constants and type guards.
 */

/* ==========================================================================
 * 0. Primitives & constants
 * ========================================================================== */

/** Unix timestamp in milliseconds (CoinGecko `market_chart` convention). */
export type UnixMs = number;

/** USD-denominated amount. */
export type Usd = number;

/** Raw `[timestampMs, value]` tuple as returned by CoinGecko. */
export type CoinGeckoPoint = [timestampMs: UnixMs, value: number];

/** Any `{ "solana": "<mint>" }` style platform map from CoinGecko. */
export type CoinGeckoPlatforms = Record<string, string>;

/** How many days of history the engine pulls per token. */
export const HISTORY_DAYS = 90 as const;

/** Number of trailing days excluded from the volume baseline (days 86–90). */
export const BASELINE_EXCLUDED_TAIL_DAYS = 5 as const;

/** Long-tail candidate filter (Blueprint §3.A). */
export const LONG_TAIL_FILTER = {
  /** CoinGecko category slug. */
  category: 'solana-ecosystem',
  /** Minimum market cap in USD. */
  minMarketCap: 100_000,
  /** Maximum market cap in USD. */
  maxMarketCap: 10_000_000,
  /** Minimum 24h volume in USD. */
  minVolume24h: 15_000,
  /** How many long-tail candidates to pull 90d history for (Pro tier). */
  candidateLimit: 50,
  /** Max parallel `/market_chart` requests per batch. */
  concurrency: 5,
} as const;

/** Scoring thresholds (Blueprint §3.B). */
export const SCORING_THRESHOLDS = {
  /** Strong breakout signal. */
  breakoutRatioStrong: 2.5,
  /** 24h price change must sit inside this band to be "suppressed". */
  priceChangeMinPct: -5,
  priceChangeMaxPct: 18,
  /** |Δp24h| below this counts as fully stealthy for scoring. */
  stealthPriceBandPct: 15,
  /** Volume / market cap sweet spot for healthy turnover. */
  turnoverIdealMin: 0.05,
  turnoverIdealMax: 0.5,
  /** Churn / slippage trap conditions. */
  trapTurnoverMin: 0.8,
  trapPriceChangePct: 40,
  /** Silent accumulation requires volume breakout + suppressed price. */
  silentVolumeRatioMin: 2.5,
  silentPriceChangeAbsPctMax: 15,
} as const;

/** Score weights — must total 100. */
export const SCORE_WEIGHTS = {
  volumeBreakout: 50,
  stealthPrice: 30,
  turnover: 20,
} as const;

/* ==========================================================================
 * 1. CoinGecko raw payloads
 * ========================================================================== */

/**
 * One row of `GET /coins/markets?vs_currency=usd&category=solana-ecosystem`.
 * Only the fields the engine consumes are declared; the API returns more and
 * unknown keys are simply ignored.
 */
export interface CoinGeckoMarketItem {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  current_price: number | null;
  market_cap: number | null;
  market_cap_rank: number | null;
  total_volume: number | null;
  price_change_percentage_24h: number | null;
  price_change_percentage_24h_in_currency?: number | null;
  fully_diluted_valuation?: number | null;
  circulating_supply?: number | null;
  total_supply?: number | null;
  ath?: number | null;
  ath_change_percentage?: number | null;
  last_updated?: string;
  /** Present on `/coins/markets` when requested — used for `platforms.solana`. */
  platforms?: CoinGeckoPlatforms;
}

/**
 * `GET /coins/{id}/market_chart?vs_currency=usd&days=90`.
 * Prices/market caps are `[timestampMs, value]`; volumes are the USD volume
 * of that bucket (hourly for 1–90 days on CoinGecko Pro).
 */
export interface CoinGeckoMarketChartRaw {
  prices: CoinGeckoPoint[];
  market_caps: CoinGeckoPoint[];
  total_volumes: CoinGeckoPoint[];
}

/** Optional `/coins/{id}` shape, used only to resolve `platforms.solana`. */
export interface CoinGeckoCoinDetailRaw {
  id: string;
  symbol: string;
  name: string;
  platforms?: CoinGeckoPlatforms;
  detail_platforms?: Record<string, { decimal_place: number | null; contract_address: string }>;
}

/** Normalized error from the CoinGecko client (never thrown to the UI raw). */
export interface CoinGeckoApiError {
  status: number;
  /** True when the failure was an HTTP 429 / rate-limit response. */
  rateLimited: boolean;
  message: string;
  /** Endpoint (path only, no key) that failed. */
  endpoint: string;
  retryAfterSeconds?: number;
}

/* ==========================================================================
 * 2. Derived 90-day metrics
 * ========================================================================== */

/** One day-bucket of history after daily aggregation, chart-ready. */
export interface HistoryPoint {
  /** Bucket start, unix ms. */
  t: UnixMs;
  /** Bucket start as ISO date (YYYY-MM-DD, UTC) — handy for tooltips. */
  date: string;
  /** Close price of the bucket, USD. */
  price: Usd;
  /** Summed USD volume of the bucket. */
  volume: Usd;
}

/** Normalized 90-day series: daily buckets, ascending time, gaps filled. */
export interface HistoricalSeries {
  points: HistoryPoint[];
  /** First / last bucket timestamps actually covered. */
  from: UnixMs;
  to: UnixMs;
  /** Number of daily buckets (≤ HISTORY_DAYS). */
  dayCount: number;
}

/** Volume & price statistics derived from the 90-day series. */
export interface VolumeMetrics {
  /** Average daily USD volume of days 1…85 (tail of 5 days excluded). */
  baselineDailyVolume: Usd;
  /** Trailing 24h USD volume (last bucket / `total_volume` from markets). */
  volume24h: Usd;
  /** R_vol = V_24h / V_base. `null` when baseline is 0. */
  breakoutRatio: number | null;
  /** Percentage change vs baseline, e.g. 340 → "+340% Breakout". */
  breakoutPct: number | null;
  /** 24h price change, percent (negative = down). */
  priceChange24hPct: number;
  /** V_24h / market cap. `null` when market cap is 0/unknown. */
  volumeToMarketCap: number | null;
  /** Peak daily volume of the window and when it happened. */
  peakDailyVolume: Usd;
  peakDailyVolumeAt: UnixMs | null;
  /** Standard deviation of baseline volume — used to judge how "dormant" it was. */
  baselineVolatility: number;
  /** Average price over the baseline window. */
  baselineAvgPrice: Usd;
}

/* ==========================================================================
 * 3. Scoring, signals & risk flags
 * ========================================================================== */

/** Coarse letter grade for quick scanning in the radar feed. */
export type ScoreGrade = 'A' | 'B' | 'C' | 'D';

/** Component breakdown of the Dormant Awakening Score. */
export interface AwakeningScoreBreakdown {
  /** 0…50 — weighted volume breakout component. */
  volume: number;
  /** 0…30 — weighted "stealth price" component. */
  stealth: number;
  /** 0…20 — weighted volume/market-cap turnover component. */
  turnover: number;
}

/** Dormant Awakening Score, 0–100 total. */
export interface AwakeningScore {
  /** Total, rounded to one decimal. */
  total: number;
  breakdown: AwakeningScoreBreakdown;
  grade: ScoreGrade;
  /** Human label, e.g. "Awakening", "Dormant", "Explosive". */
  label: string;
}

/** Signal badges shown on a radar card. */
export type SignalTag =
  | 'SILENT_ACCUMULATION'
  | 'HIGH_LP_YIELD_OPPORTUNITY'
  | 'HIGH_SLIPPAGE_CHURN_RISK'
  | 'WATCHLIST'
  | 'INSUFFICIENT_DATA';

/** Feed filter ids used by the hero filter bar (Blueprint Phase 3). */
export type RadarFilterId = 'all' | 'silent' | 'lp' | 'trap';

/** Liquidity-trap / churn risk assessment. */
export interface LiquidityTrap {
  /** True when churn/slippage conditions are met. */
  isTrap: boolean;
  severity: 'none' | 'watch' | 'high';
  /** Short machine code — mirrors the badge text. */
  code: 'HIGH_SLIPPAGE_CHURN_RISK' | 'ELEVATED_CHURN' | 'NONE';
  /** Human-readable reason(s) for the flag, already formatted. */
  reasons: string[];
}

/** Everything the scoring engine returns for one token. */
export interface TokenScore {
  awakening: AwakeningScore;
  liquidityTrap: LiquidityTrap;
  signals: SignalTag[];
  metrics: VolumeMetrics;
  /** Whether the token had enough history to score honestly. */
  dataSufficient: boolean;
  /** Non-fatal data notes (e.g. "only 62 buckets returned"). */
  warnings: string[];
}

/* ==========================================================================
 * 4. AI brief
 * ========================================================================== */

/** Outcome of one AI inference (2 short sentences, on-chain analyst voice). */
export interface AiBrief {
  /** Max 2 sentences. Empty string when generation failed. */
  text: string;
  /** Model id that produced it. */
  model: string;
  /** ISO timestamp of generation. */
  generatedAt: string;
  /** True when served from the TTL cache instead of a fresh call. */
  cached: boolean;
  /** Set when the LLM call failed — UI falls back to quant-only text. */
  error?: string;
}

/** Payload sent to the LLM (Phase 2.1). */
export interface AiBriefPromptInput {
  tokenId: string;
  name: string;
  symbol: string;
  marketCapUsd: Usd;
  volume24hUsd: Usd;
  breakoutRatio: number | null;
  priceChange24hPct: number;
  awakeningScore: number;
  signals: SignalTag[];
}

/* ==========================================================================
 * 5. API surface
 * ========================================================================== */

/** One scored token in the radar feed. */
export interface RadarToken {
  /** CoinGecko coin id (`dogwifcoin`, …). */
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  /** Solana mint address (`platforms.solana`). `null` when CoinGecko omits it. */
  contractAddress: string | null;
  /** Tokenised equity / RWA wrapper (Ondo, xStock, Backpack Securities). */
  isRwa: boolean;

  price: Usd;
  marketCap: Usd;
  volume24h: Usd;

  score: TokenScore;
  /** 90-day daily series, chart-ready (Phase 3 dual chart). */
  history: HistoricalSeries;
  /** AI analysis; `null` until Phase 2 lands. */
  aiBrief: AiBrief | null;

  /** Pre-built external links (Phase 4). */
  links: TokenLinks;
}

/** External action links for the on-chain drawer. */
export interface TokenLinks {
  solscan: string | null;
  rugcheck: string | null;
  jupiterSwap: string | null;
  meteora: string | null;
  orca: string | null;
}

/** Metadata about the data run — surfaced so the UI never lies about freshness. */
export interface RadarMeta {
  /** Where the data came from. */
  source: 'coingecko' | 'coingecko-pro';
  /** ISO timestamp when the upstream calls ran. */
  fetchedAt: string;
  /** Seconds the payload is considered fresh (Next.js `revalidate`). */
  revalidateSeconds: number;
  /** Filter actually applied, echoed for transparency. */
  filter: typeof LONG_TAIL_FILTER;
  /** How many raw candidates passed the market-cap/volume screen. */
  screenedCount: number;
  /** How many got a full 90-day pull + score. */
  scoredCount: number;
  /** Non-fatal issues (partial failures, throttling, missing contracts). */
  warnings: string[];
}

/** `GET /api/radar` response body. */
export interface RadarResponse {
  ok: boolean;
  meta: RadarMeta;
  tokens: RadarToken[];
  /** Present only when `ok === false` or partially degraded. */
  error?: string;
}

/** `GET /api/radar?filter=silent` query params, normalized. */
export interface RadarQuery {
  filter: RadarFilterId;
  limit: number;
  /** Force a refresh (bypasses cache) — admin/demo only. */
  fresh: boolean;
}

/* ==========================================================================
 * 6. Type guards / helpers
 * ========================================================================== */

/** Narrow unknown JSON to a CoinGecko point array without trusting it. */
export function isCoinGeckoPoint(value: unknown): value is CoinGeckoPoint {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number'
  );
}

const SOLANA_MINT_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** True when a string looks like a canonical Solana mint / pubkey. */
export function isSolanaMintAddress(value: string | null | undefined): value is string {
  return typeof value === 'string' && SOLANA_MINT_REGEX.test(value.trim());
}

/** Read the Solana mint from any platform map; `null` when absent/invalid. */
export function solanaMintFrom(platforms: CoinGeckoPlatforms | undefined): string | null {
  const mint = platforms?.solana?.trim();
  return isSolanaMintAddress(mint) ? mint : null;
}

/** True when a market row fits the long-tail screen (Blueprint §3.A). */
export function isLongTailCandidate(coin: CoinGeckoMarketItem): boolean {
  const mcap = coin.market_cap ?? 0;
  const vol = coin.total_volume ?? 0;
  return (
    mcap >= LONG_TAIL_FILTER.minMarketCap &&
    mcap <= LONG_TAIL_FILTER.maxMarketCap &&
    vol >= LONG_TAIL_FILTER.minVolume24h
  );
}

/** Map a 0–100 score to its letter grade. */
export function gradeForScore(total: number): ScoreGrade {
  if (total >= 80) return 'A';
  if (total >= 65) return 'B';
  if (total >= 45) return 'C';
  return 'D';
}
