"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  Droplets,
  Loader2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { TokenAvatar } from "@/components/SignalTable";
import { TrendSpark } from "@/components/TrendSpark";
import { RISK_CLASS, RISK_DOT, RISK_LABEL, riskOf } from "@/components/radar-options";
import { formatPct, formatRatio, formatUsd, shortenAddress } from "@/lib/format";
import { SCORE_WEIGHTS, type AiBrief, type RadarToken } from "@/types/radar";

export type BriefState = "idle" | "loading" | "ready" | "error";

export interface TokenDrawerProps {
  token: RadarToken | null;
  onClose: () => void;
  brief: AiBrief | null;
  briefState: BriefState;
  briefError: string | null;
  onGenerate: (token: RadarToken) => void;
}

export function TokenDrawer({ token, onClose, brief, briefState, briefError, onGenerate }: TokenDrawerProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [token, onClose]);

  if (!token) return null;

  const { score, history, links } = token;
  const { awakening, metrics, signals, liquidityTrap } = score;
  const risk = riskOf(token);

  async function copyMint() {
    if (!token?.contractAddress) return;
    try {
      await navigator.clipboard.writeText(token.contractAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  const breakdown = [
    { label: "Volume breakout", value: awakening.breakdown.volume, max: SCORE_WEIGHTS.volumeBreakout, tone: "bg-signal" },
    { label: "Stealth price", value: awakening.breakdown.stealth, max: SCORE_WEIGHTS.stealthPrice, tone: "bg-accent" },
    { label: "Turnover", value: awakening.breakdown.turnover, max: SCORE_WEIGHTS.turnover, tone: "bg-warn" },
  ];

  const actions = [
    { href: links.jupiterSwap, label: "Jupiter Swap", note: "Instant swap", icon: <ArrowUpRight size={12} /> },
    { href: links.meteora, label: "Meteora Pools", note: "LP routing", icon: <Droplets size={12} /> },
    { href: links.solscan, label: "Solscan", note: "Verify mint", icon: <ShieldCheck size={12} /> },
    { href: links.rugcheck, label: "RugCheck", note: "Contract risk", icon: <ShieldCheck size={12} /> },
  ];

  return (
    <>
      <div className="backdrop-in fixed inset-0 z-40 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${token.name} deep dive`}
        className="drawer-in fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l border-line bg-panel shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-line px-4 py-3.5">
          <TokenAvatar token={token} size={36} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-1.5">
              <h2 className="font-display text-[15px] font-bold tracking-tight text-body">{token.name}</h2>
              <span className="num text-[10.5px] uppercase tracking-wide text-muted">{token.symbol}</span>
              {token.isRwa && (
                <span className="rounded border border-line-2 px-1 font-mono text-[8.5px] uppercase text-muted-2">
                  RWA
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2">
              {token.contractAddress ? (
                <button
                  type="button"
                  onClick={copyMint}
                  className="num inline-flex items-center gap-1 rounded border border-line bg-void/60 px-1.5 py-0.5 text-[10.5px] text-muted transition-colors hover:border-accent/40 hover:text-accent"
                  title={token.contractAddress}
                >
                  {copied ? <Check size={10} className="text-signal" /> : <Copy size={10} />}
                  {copied ? "copied" : shortenAddress(token.contractAddress, 6, 6)}
                </button>
              ) : (
                <span className="rounded border border-warn/30 bg-warn/10 px-1.5 py-0.5 text-[10.5px] text-warn">
                  no Solana mint
                </span>
              )}
              <span className="num text-[10px] text-muted-2">{formatUsd(token.price)}</span>
              <span className={`num text-[10px] ${metrics.priceChange24hPct >= 0 ? "text-signal" : "text-risk"}`}>
                {formatPct(metrics.priceChange24hPct)} 24h
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line text-muted transition-colors hover:border-line-2 hover:text-body"
          >
            <X size={13} />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <section className="rounded-xl border border-line bg-void/40 p-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">90-day volume vs price</h3>
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[9.5px] ${RISK_CLASS[risk]}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${RISK_DOT[risk]}`} />
                {RISK_LABEL[risk]} risk
              </span>
            </div>
            <TrendSpark
              history={history}
              volume24h={metrics.volume24h}
              baselineDailyVolume={metrics.baselineDailyVolume}
              height={190}
              interactive
              showBaseline
              showLegend
              className="mt-2"
            />
          </section>

          <section className="rounded-xl border border-line bg-void/40 p-3">
            <div className="flex items-end justify-between">
              <div>
                <h3 className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">Dormant awakening score</h3>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="num text-[34px] font-semibold leading-none text-signal">
                    {awakening.total.toFixed(1)}
                  </span>
                  <span className="num text-[11px] text-muted-2">/100</span>
                  <span className="num rounded border border-line-2 bg-panel-2 px-1.5 py-0.5 text-[10px] text-muted">
                    {awakening.grade} · {awakening.label}
                  </span>
                </div>
              </div>
              <span className="num text-[10px] text-muted-2">90d {history.dayCount} pts</span>
            </div>

            <div className="mt-3 space-y-2">
              {breakdown.map((row) => (
                <div key={row.label}>
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted">
                    <span>{row.label}</span>
                    <span className="num text-body">
                      {row.value.toFixed(1)}
                      <span className="text-muted-2">/{row.max}</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-panel-2">
                    <div
                      className={`h-full rounded-full ${row.tone}`}
                      style={{ width: `${Math.max(2, (row.value / row.max) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="grid grid-cols-2 gap-1.5">
            <Stat label="90d avg volume" value={formatUsd(metrics.baselineDailyVolume)} />
            <Stat label="24h volume" value={formatUsd(metrics.volume24h)} />
            <Stat label="Vol. breakout" value={formatRatio(metrics.breakoutRatio)} tone="text-signal" />
            <Stat label="Vol / MCap" value={metrics.volumeToMarketCap === null ? "—" : `${(metrics.volumeToMarketCap * 100).toFixed(1)}%`} />
            <Stat label="Market cap" value={formatUsd(token.marketCap)} />
            <Stat label="Peak daily vol" value={formatUsd(metrics.peakDailyVolume)} />
          </section>

          {signals.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {signals.map((signal) => (
                <span
                  key={signal}
                  className="rounded-full border border-line-2 bg-panel-2 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-wide text-muted"
                >
                  {signal.replaceAll("_", " ").toLowerCase()}
                </span>
              ))}
            </div>
          )}

          {liquidityTrap.reasons.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-warn/25 bg-warn/5 p-2.5">
              {liquidityTrap.reasons.map((reason) => (
                <li key={reason} className="text-[11px] leading-relaxed text-warn">
                  {reason}
                </li>
              ))}
            </ul>
          )}

          <section className="rounded-xl border border-line bg-void/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted">
                <Sparkles size={11} className="text-accent" />
                AI signal brief
              </h3>
              {brief ? (
                <span className="num text-[9.5px] text-muted-2">{brief.model}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onGenerate(token)}
                  disabled={briefState === "loading"}
                  className="inline-flex items-center gap-1.5 rounded-md border border-accent/40 bg-accent/10 px-2 py-1 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-60"
                >
                  {briefState === "loading" ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                  {briefState === "loading" ? "Generating" : "Generate AI Signal Brief"}
                </button>
              )}
            </div>

            {briefState === "loading" && !brief ? (
              <div className="mt-2 space-y-1.5">
                <div className="skeleton h-2.5 w-full rounded" />
                <div className="skeleton h-2.5 w-4/5 rounded" />
              </div>
            ) : brief ? (
              <p className="mt-2 text-[12.5px] leading-relaxed text-body/90">{brief.text}</p>
            ) : briefState === "error" ? (
              <p className="mt-2 text-[11.5px] text-risk">{briefError ?? "Brief generation failed."}</p>
            ) : (
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                Two-sentence readout of the volume-vs-price behaviour, generated from the token&apos;s own metrics.
              </p>
            )}
          </section>

          <section className="grid grid-cols-2 gap-1.5">
            {actions.map((action) =>
              action.href ? (
                <a
                  key={action.label}
                  href={action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-void/40 px-2.5 py-2 transition-colors hover:border-accent/40 hover:bg-accent/5"
                >
                  <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-body">
                    <span className="text-accent">{action.icon}</span>
                    {action.label}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wide text-muted-2">{action.note}</span>
                </a>
              ) : (
                <span
                  key={action.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-void/20 px-2.5 py-2 opacity-50"
                >
                  <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
                    <span>{action.icon}</span>
                    {action.label}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wide text-muted-2">no mint</span>
                </span>
              ),
            )}
          </section>
        </div>
      </aside>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md border border-line bg-void/40 px-2.5 py-2">
      <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted-2">{label}</div>
      <div className={`num mt-0.5 text-[12.5px] ${tone ?? "text-body"}`}>{value}</div>
    </div>
  );
}
