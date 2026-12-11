"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, ChevronRight, Droplets, ShieldCheck } from "lucide-react";
import { TokenAvatar } from "@/components/SignalTable";
import { TrendSpark } from "@/components/TrendSpark";
import { RISK_CLASS, RISK_DOT, RISK_LABEL, riskOf } from "@/components/radar-options";
import { formatPct, formatRatio, formatUsd } from "@/lib/format";
import type { RadarToken } from "@/types/radar";

export interface TokenGridProps {
  tokens: RadarToken[];
  onSelect: (token: RadarToken) => void;
}

export function TokenGrid({ tokens, onSelect }: TokenGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {tokens.map((token, index) => {
        const { awakening, metrics } = token.score;
        const risk = riskOf(token);
        return (
          <article
            key={token.id}
            className="row-rise panel flex flex-col gap-3 rounded-xl p-3.5 transition-colors hover:border-line-2"
            style={{ animationDelay: `${Math.min(index, 12) * 24}ms` }}
          >
            <div className="flex items-start gap-2.5">
              <TokenAvatar token={token} size={32} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <h3 className="num text-[12.5px] font-semibold uppercase tracking-wide text-body">{token.symbol}</h3>
                  {token.isRwa && (
                    <span className="rounded border border-line-2 px-1 font-mono text-[8.5px] uppercase text-muted-2">
                      RWA
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] text-muted">{token.name}</div>
              </div>
              <div className="text-right">
                <div className="num text-[19px] font-semibold leading-none text-signal">{awakening.total.toFixed(1)}</div>
                <div className="num mt-0.5 text-[9px] uppercase tracking-[0.14em] text-muted-2">
                  {awakening.grade} · {awakening.label}
                </div>
              </div>
            </div>

            <TrendSpark
              history={token.history}
              volume24h={metrics.volume24h}
              baselineDailyVolume={metrics.baselineDailyVolume}
              height={46}
            />

            <div className="grid grid-cols-2 gap-1.5">
              <Cell label="90d avg vol" value={formatUsd(metrics.baselineDailyVolume)} />
              <Cell label="24h vol" value={formatUsd(metrics.volume24h)} />
              <Cell
                label="Breakout"
                value={formatRatio(metrics.breakoutRatio)}
                tone={(metrics.breakoutRatio ?? 0) >= 2.5 ? "text-signal" : undefined}
              />
              <Cell label="Price 24h" value={formatPct(metrics.priceChange24hPct)} tone={metrics.priceChange24hPct >= 0 ? "text-signal" : "text-risk"} />
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${RISK_CLASS[risk]}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${RISK_DOT[risk]}`} />
                {RISK_LABEL[risk]}
              </span>
              <span className="num text-[10px] text-muted-2">MCap {formatUsd(token.marketCap)}</span>
            </div>

            <div className="flex items-center gap-1.5 border-t border-line pt-2.5">
              <QuickLink href={token.links.jupiterSwap} icon={<ArrowUpRight size={10} />} label="Jupiter" />
              <QuickLink href={token.links.meteora} icon={<Droplets size={10} />} label="Meteora" />
              <QuickLink href={token.links.solscan} icon={<ShieldCheck size={10} />} label="Solscan" />
              <button
                type="button"
                onClick={() => onSelect(token)}
                className="ml-auto inline-flex items-center gap-0.5 rounded-md border border-accent/40 bg-accent/10 px-2 py-1 text-[10.5px] font-medium text-accent transition-colors hover:bg-accent/20"
              >
                Details
                <ChevronRight size={10} />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function Cell({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md border border-line/70 bg-void/40 px-2 py-1.5">
      <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted-2">{label}</div>
      <div className={`num text-[12px] ${tone ?? "text-body"}`}>{value}</div>
    </div>
  );
}

function QuickLink({ href, icon, label }: { href: string | null; icon: ReactNode; label: string }) {
  if (!href) {
    return (
      <span className="inline-flex cursor-not-allowed items-center gap-1 rounded-md border border-line px-1.5 py-1 text-[10px] text-muted-2 opacity-60">
        {icon}
        {label}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-1 text-[10px] text-muted transition-colors hover:border-accent/40 hover:text-accent"
    >
      {icon}
      {label}
    </a>
  );
}
