"use client";

import Image from "next/image";
import { ChevronRight } from "lucide-react";
import { TrendSpark } from "@/components/TrendSpark";
import { RISK_CLASS, RISK_DOT, RISK_LABEL, riskOf } from "@/components/radar-options";
import { formatPct, formatRatio, formatUsd } from "@/lib/format";
import type { RadarToken } from "@/types/radar";

export interface SignalTableProps {
  tokens: RadarToken[];
  onSelect: (token: RadarToken) => void;
}

export function TokenAvatar({ token, size = 28 }: { token: RadarToken; size?: number }) {
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-lg border border-line bg-panel-2"
      style={{ width: size, height: size }}
    >
      {token.image ? (
        <Image src={token.image} alt="" width={size} height={size} className="h-full w-full object-cover" unoptimized />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-mono text-[10px] uppercase text-muted">
          {token.symbol.slice(0, 2)}
        </span>
      )}
    </span>
  );
}

export function SignalTable({ tokens, onSelect }: SignalTableProps) {
  return (
    <div className="panel overflow-hidden rounded-xl">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] border-collapse text-left">
          <thead>
            <tr className="border-b border-line bg-panel-2/60">
              {["Token", "Awakening", "Vol. breakout", "Market cap", "24h volume", "90D trend", "Risk", ""].map(
                (label, index) => (
                  <th
                    key={label || `col-${index}`}
                    scope="col"
                    className={`whitespace-nowrap px-3 py-2.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted ${
                      index === 0 ? "pl-4" : ""
                    } ${index === 5 ? "w-[170px]" : ""}`}
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {tokens.map((token, index) => {
              const { awakening, metrics } = token.score;
              const risk = riskOf(token);
              return (
                <tr
                  key={token.id}
                  onClick={() => onSelect(token)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(token);
                    }
                  }}
                  tabIndex={0}
                  aria-label={`Open ${token.name} details`}
                  className="row-rise cursor-pointer border-b border-line/60 outline-none transition-colors last:border-0 hover:bg-panel-2/70 focus-visible:bg-panel-2/70"
                  style={{ animationDelay: `${Math.min(index, 14) * 18}ms` }}
                >
                  <td className="px-3 py-2.5 pl-4">
                    <div className="flex items-center gap-2.5">
                      <TokenAvatar token={token} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="num text-[12px] font-semibold uppercase tracking-wide text-body">
                            {token.symbol}
                          </span>
                          {token.isRwa && (
                            <span className="rounded border border-line-2 px-1 font-mono text-[8.5px] uppercase tracking-wide text-muted-2">
                              RWA
                            </span>
                          )}
                        </div>
                        <div className="max-w-[190px] truncate text-[11px] text-muted">{token.name}</div>
                      </div>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="flex items-baseline gap-1.5">
                      <span className="num text-[17px] font-semibold leading-none text-signal">
                        {awakening.total.toFixed(1)}
                      </span>
                      <span className="num rounded border border-line-2 bg-panel-2 px-1 text-[9px] text-muted">
                        {awakening.grade}
                      </span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span
                      className={`num text-[13px] ${
                        (metrics.breakoutRatio ?? 0) >= 2.5 ? "text-signal" : "text-body"
                      }`}
                    >
                      {formatRatio(metrics.breakoutRatio)}
                    </span>
                    {metrics.breakoutPct !== null && (
                      <div className="num text-[10px] text-muted-2">{formatPct(metrics.breakoutPct, 0)}</div>
                    )}
                  </td>

                  <td className="num whitespace-nowrap px-3 py-2.5 text-[12px] text-body">{formatUsd(token.marketCap)}</td>
                  <td className="num whitespace-nowrap px-3 py-2.5 text-[12px] text-body">{formatUsd(token.volume24h)}</td>

                  <td className="px-3 py-2.5">
                    <TrendSpark
                      history={token.history}
                      volume24h={metrics.volume24h}
                      baselineDailyVolume={metrics.baselineDailyVolume}
                      height={30}
                      className="w-[150px]"
                    />
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] ${RISK_CLASS[risk]}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${RISK_DOT[risk]}`} />
                      {RISK_LABEL[risk]}
                    </span>
                  </td>

                  <td className="px-2 py-2.5 text-right">
                    <ChevronRight size={14} className="ml-auto text-muted-2" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
