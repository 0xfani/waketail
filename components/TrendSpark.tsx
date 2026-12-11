"use client";

import { useMemo, useState } from "react";
import { formatUsd } from "@/lib/format";
import type { HistoricalSeries } from "@/types/radar";

export interface TrendSparkProps {
  history: HistoricalSeries;
  volume24h: number;
  baselineDailyVolume?: number;
  /** CSS height of the plot, px. */
  height?: number;
  className?: string;
  /** Hover crosshair + tooltip (drawer). */
  interactive?: boolean;
  showBaseline?: boolean;
  showLegend?: boolean;
}

const W = 100;
const H = 40;

/**
 * Dual-layer 90-day trend: green volume bars under an orange price line.
 * Pure SVG, no chart library — 50 of these render comfortably in one table.
 */
export function TrendSpark({
  history,
  volume24h,
  baselineDailyVolume = 0,
  height = 34,
  className,
  interactive = false,
  showBaseline = false,
  showLegend = false,
}: TrendSparkProps) {
  const [hover, setHover] = useState<number | null>(null);
  const points = useMemo(() => history.points.slice(-90), [history.points]);

  if (points.length < 2) {
    return (
      <div
        className={`flex items-center justify-center rounded border border-line bg-panel-2 font-mono text-[9.5px] text-muted-2 ${className ?? ""}`}
        style={{ height }}
      >
        no history
      </div>
    );
  }

  const volumes = points.map((point, index) =>
    index === points.length - 1 ? Math.max(point.volume, volume24h) : point.volume,
  );
  const peak = Math.max(...volumes, baselineDailyVolume, 1);
  const prices = points.map((point) => point.price);
  const priceMin = Math.min(...prices);
  const priceMax = Math.max(...prices);
  const priceSpan = priceMax - priceMin || 1;

  const step = W / points.length;
  const barWidth = Math.max(step * 0.62, 0.35);
  const hotStart = points.length - 5;
  const baselineY = H - (baselineDailyVolume / peak) * (H - 3);

  const xOf = (index: number) => (index + 0.5) * step;
  const priceY = (price: number) => 3 + (1 - (price - priceMin) / priceSpan) * (H - 8);

  const pricePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${xOf(index).toFixed(2)},${priceY(point.price).toFixed(2)}`)
    .join(" ");

  const active = hover !== null ? points[hover] : null;

  return (
    <div className={`relative ${className ?? ""}`} style={{ height }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
        role="img"
        aria-label={`90-day trend: ${points.length} daily buckets, 24h volume ${formatUsd(volume24h)}`}
        onPointerLeave={() => setHover(null)}
        onPointerMove={
          interactive
            ? (event) => {
                const box = event.currentTarget.getBoundingClientRect();
                const ratio = (event.clientX - box.left) / box.width;
                setHover(Math.min(points.length - 1, Math.max(0, Math.floor(ratio * points.length))));
              }
            : undefined
        }
      >
        {volumes.map((volume, index) => {
          const barHeight = Math.max((volume / peak) * (H - 2), volume > 0 ? 0.5 : 0);
          const hot = index >= hotStart;
          return (
            <rect
              key={points[index].t}
              x={index * step + (step - barWidth) / 2}
              y={H - barHeight}
              width={barWidth}
              height={barHeight}
              rx={0.3}
              fill="#22c55e"
              fillOpacity={hot ? 0.95 : 0.3}
            />
          );
        })}

        {showBaseline && baselineDailyVolume > 0 && (
          <line
            x1={0}
            x2={W}
            y1={baselineY}
            y2={baselineY}
            stroke="#f97316"
            strokeWidth={0.5}
            strokeDasharray="2 2"
            strokeOpacity={0.7}
            vectorEffect="non-scaling-stroke"
          />
        )}

        <path
          d={pricePath}
          fill="none"
          stroke="#f97316"
          strokeWidth={1.15}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />

        {active && hover !== null && (
          <>
            <line
              x1={xOf(hover)}
              x2={xOf(hover)}
              y1={0}
              y2={H}
              stroke="#8a857d"
              strokeWidth={0.5}
              strokeDasharray="1.5 1.5"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={xOf(hover)} cy={priceY(active.price)} r={1.1} fill="#f97316" />
          </>
        )}
      </svg>

      {interactive && active && hover !== null && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md border border-line-2 bg-void/95 px-2 py-1.5 shadow-xl"
          style={{ left: `${((hover + 0.5) / points.length) * 100}%` }}
        >
          <div className="num text-[9.5px] text-muted">{active.date}</div>
          <div className="num text-[11px] text-accent">{formatUsd(active.price)}</div>
          <div className="num text-[11px] text-signal">vol {formatUsd(active.volume)}</div>
        </div>
      )}

      {showLegend && (
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-sm bg-signal" /> 90d volume
            <span className="ml-2 inline-block h-px w-4 bg-accent" /> price
            {showBaseline && (
              <>
                <span className="ml-2 inline-block h-px w-4 border-t border-dashed border-accent/70" /> baseline
              </>
            )}
          </span>
          <span className="num">24h {formatUsd(volume24h)}</span>
        </div>
      )}
    </div>
  );
}
