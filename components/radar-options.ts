import type { RadarFilterId, RadarToken } from "@/types/radar";

export type SortKey = "score" | "breakout" | "volume" | "change";
export type ViewMode = "table" | "grid";
export type RiskLevel = "none" | "watch" | "high";

export const FILTER_TABS: { id: RadarFilterId; label: string }[] = [
  { id: "all", label: "All signals" },
  { id: "silent", label: "Silent Accumulation" },
  { id: "lp", label: "LP Yield Gems" },
  { id: "trap", label: "Trap Alerts" },
];

export const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "score", label: "Highest score" },
  { id: "breakout", label: "Highest breakout" },
  { id: "volume", label: "Highest 24h volume" },
  { id: "change", label: "Biggest 24h move" },
];

export function matchesFilter(token: RadarToken, filter: RadarFilterId): boolean {
  if (filter === "silent") return token.score.signals.includes("SILENT_ACCUMULATION");
  if (filter === "lp") return token.score.signals.includes("HIGH_LP_YIELD_OPPORTUNITY");
  if (filter === "trap") return token.score.liquidityTrap.isTrap || token.score.signals.includes("HIGH_SLIPPAGE_CHURN_RISK");
  return true;
}

export function sortValue(token: RadarToken, key: SortKey): number {
  if (key === "breakout") return token.score.metrics.breakoutRatio ?? 0;
  if (key === "volume") return token.volume24h;
  if (key === "change") return token.score.metrics.priceChange24hPct;
  return token.score.awakening.total;
}

export function riskOf(token: RadarToken): RiskLevel {
  if (token.score.liquidityTrap.isTrap) return "high";
  if (token.score.liquidityTrap.severity === "watch") return "watch";
  return "none";
}

export const RISK_LABEL: Record<RiskLevel, string> = { none: "None", watch: "Watch", high: "High" };

export const RISK_CLASS: Record<RiskLevel, string> = {
  none: "border-signal/25 bg-signal/10 text-signal",
  watch: "border-warn/25 bg-warn/10 text-warn",
  high: "border-risk/30 bg-risk/10 text-risk",
};

export const RISK_DOT: Record<RiskLevel, string> = {
  none: "bg-signal",
  watch: "bg-warn",
  high: "bg-risk",
};
