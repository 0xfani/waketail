import {
  BASELINE_EXCLUDED_TAIL_DAYS,
  HISTORY_DAYS,
  SCORING_THRESHOLDS,
  SCORE_WEIGHTS,
  gradeForScore,
  type AwakeningScore,
  type HistoricalSeries,
  type LiquidityTrap,
  type SignalTag,
  type TokenLinks,
  type TokenScore,
  type VolumeMetrics,
} from '@/types/radar';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round1 = (value: number) => Math.round(value * 10) / 10;

export function calculateVolumeMetrics(history: HistoricalSeries, volume24h: number, marketCap: number, priceChange24hPct: number): VolumeMetrics {
  const available = history.points;
  const baselineEnd = Math.max(0, available.length - BASELINE_EXCLUDED_TAIL_DAYS);
  const baselinePoints = available.slice(0, baselineEnd);
  const volumes = baselinePoints.map((point) => point.volume).filter(Number.isFinite);
  const baselineDailyVolume = volumes.length ? volumes.reduce((sum, value) => sum + value, 0) / volumes.length : 0;
  const breakoutRatio = baselineDailyVolume > 0 ? volume24h / baselineDailyVolume : null;
  const baselineVolatility = volumes.length ? Math.sqrt(volumes.reduce((sum, value) => sum + (value - baselineDailyVolume) ** 2, 0) / volumes.length) : 0;
  const peak = available.reduce((best, point) => point.volume > best.volume ? point : best, { volume: 0, t: 0 });
  return {
    baselineDailyVolume, volume24h, breakoutRatio,
    breakoutPct: breakoutRatio === null ? null : (breakoutRatio - 1) * 100,
    priceChange24hPct, volumeToMarketCap: marketCap > 0 ? volume24h / marketCap : null,
    peakDailyVolume: peak.volume, peakDailyVolumeAt: peak.t || null, baselineVolatility,
    baselineAvgPrice: baselinePoints.length ? baselinePoints.reduce((sum, point) => sum + point.price, 0) / baselinePoints.length : 0,
  };
}

export function calculateAwakeningScore(metrics: VolumeMetrics): AwakeningScore {
  const ratio = metrics.breakoutRatio ?? 0;
  const volumeScore = clamp(ratio / 5, 0, 1) * SCORE_WEIGHTS.volumeBreakout;
  const stealthScore = clamp(1 - Math.abs(metrics.priceChange24hPct) / SCORING_THRESHOLDS.stealthPriceBandPct, 0, 1) * SCORE_WEIGHTS.stealthPrice;
  const turnover = metrics.volumeToMarketCap ?? 0;
  const turnoverScore = turnover >= SCORING_THRESHOLDS.turnoverIdealMin && turnover <= SCORING_THRESHOLDS.turnoverIdealMax
    ? SCORE_WEIGHTS.turnover
    : turnover < SCORING_THRESHOLDS.turnoverIdealMin
      ? clamp(turnover / SCORING_THRESHOLDS.turnoverIdealMin, 0, 1) * SCORE_WEIGHTS.turnover
      : clamp(SCORING_THRESHOLDS.turnoverIdealMax / turnover, 0, 1) * SCORE_WEIGHTS.turnover;
  const total = round1(volumeScore + stealthScore + turnoverScore);
  return { total, breakdown: { volume: round1(volumeScore), stealth: round1(stealthScore), turnover: round1(turnoverScore) }, grade: gradeForScore(total), label: total >= 80 ? 'High Awakening' : total >= 60 ? 'Awakening' : total >= 35 ? 'Watch' : 'Dormant' };
}

export function assessLiquidityTrap(metrics: VolumeMetrics): LiquidityTrap {
  const turnover = metrics.volumeToMarketCap ?? 0;
  const extremeMove = Math.abs(metrics.priceChange24hPct) > SCORING_THRESHOLDS.trapPriceChangePct;
  if (turnover > SCORING_THRESHOLDS.trapTurnoverMin && extremeMove) return {
    isTrap: true, severity: 'high', code: 'HIGH_SLIPPAGE_CHURN_RISK',
    reasons: [`24h volume is ${(turnover * 100).toFixed(1)}% of market cap`, `24h price move is ${metrics.priceChange24hPct.toFixed(1)}%`],
  };
  if (turnover > SCORING_THRESHOLDS.trapTurnoverMin || extremeMove) return {
    isTrap: false, severity: 'watch', code: 'ELEVATED_CHURN',
    reasons: [turnover > SCORING_THRESHOLDS.trapTurnoverMin ? 'Turnover exceeds 80% of market cap' : 'Price move exceeds 40%'],
  };
  return { isTrap: false, severity: 'none', code: 'NONE', reasons: [] };
}

export function scoreToken(input: { history: HistoricalSeries; volume24h: number; marketCap: number; priceChange24hPct: number }): TokenScore {
  const metrics = calculateVolumeMetrics(input.history, input.volume24h, input.marketCap, input.priceChange24hPct);
  const awakening = calculateAwakeningScore(metrics);
  const liquidityTrap = assessLiquidityTrap(metrics);
  const dataSufficient = input.history.points.length >= HISTORY_DAYS - BASELINE_EXCLUDED_TAIL_DAYS;
  const signals: SignalTag[] = [];
  if (liquidityTrap.isTrap) signals.push('HIGH_SLIPPAGE_CHURN_RISK');
  if ((metrics.breakoutRatio ?? 0) >= SCORING_THRESHOLDS.silentVolumeRatioMin && Math.abs(input.priceChange24hPct) <= SCORING_THRESHOLDS.silentPriceChangeAbsPctMax) signals.push('SILENT_ACCUMULATION', 'HIGH_LP_YIELD_OPPORTUNITY');
  if (!signals.length && dataSufficient) signals.push('WATCHLIST');
  if (!dataSufficient) signals.push('INSUFFICIENT_DATA');
  return { awakening, liquidityTrap, signals, metrics, dataSufficient, warnings: dataSufficient ? [] : [`Only ${input.history.points.length} daily history buckets; score is provisional.`] };
}

function encodeSearchTerm(value: string): string {
  return encodeURIComponent(value.trim());
}

export function tokenLinks(contractAddress: string | null, symbol: string): TokenLinks {
  const cleanedSymbol = symbol.trim();
  const searchTerm = contractAddress ?? cleanedSymbol;
  const encodedSearch = searchTerm ? encodeSearchTerm(searchTerm) : null;
  const encodedMint = contractAddress ? encodeSearchTerm(contractAddress) : null;
  return {
    solscan: encodedMint ? `https://solscan.io/token/${encodedMint}` : null,
    rugcheck: encodedMint ? `https://rugcheck.xyz/tokens/${encodedMint}` : null,
    jupiterSwap: encodedSearch ? (contractAddress ? `https://jup.ag/swap/SOL-${encodedMint}` : `https://jup.ag/tokens/${encodedSearch}`) : null,
    meteora: encodedSearch ? `https://app.meteora.ag/pools?search=${encodedSearch}` : null,
    orca: encodedSearch ? `https://www.orca.so/search?query=${encodedSearch}` : null,
  };
}
