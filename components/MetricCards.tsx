import { AlertTriangle, Droplets, Radar, Waves } from "lucide-react";
import type { RadarToken } from "@/types/radar";

export interface MetricCardsProps {
  tokens: RadarToken[];
  scoredCount: number;
}

const pad = (value: number) => String(value).padStart(2, "0");

export function MetricCards({ tokens, scoredCount }: MetricCardsProps) {
  const silent = tokens.filter((token) => token.score.signals.includes("SILENT_ACCUMULATION")).length;
  const lp = tokens.filter((token) => token.score.signals.includes("HIGH_LP_YIELD_OPPORTUNITY")).length;
  const traps = tokens.filter((token) => token.score.liquidityTrap.isTrap).length;

  const cards = [
    {
      label: "Tokens tracked",
      value: Math.max(scoredCount, tokens.length),
      sub: "$100K–$10M market cap",
      icon: <Radar size={13} />,
      tone: "text-accent",
    },
    {
      label: "Silent accumulation",
      value: silent,
      sub: "Elevated volume, compressed price",
      icon: <Waves size={13} />,
      tone: "text-signal",
    },
    {
      label: "LP yield gems",
      value: lp,
      sub: "Liquidity opportunities to review",
      icon: <Droplets size={13} />,
      tone: "text-accent-soft",
    },
    {
      label: "Trap alerts",
      value: traps,
      sub: `${pad(traps)} high risk across the scan`,
      icon: <AlertTriangle size={13} />,
      tone: traps > 0 ? "text-risk" : "text-muted",
    },
  ];

  return (
    <section className="mx-auto grid w-full max-w-[1440px] grid-cols-2 gap-3 px-4 py-5 sm:px-6 lg:grid-cols-4">
      {cards.map((card, index) => (
        <div
          key={card.label}
          className="row-rise panel rounded-xl p-3.5 transition-colors hover:border-line-2"
          style={{ animationDelay: `${index * 40}ms` }}
        >
          <div className="flex items-center justify-between">
            <span className={`flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel-2 ${card.tone}`}>
              {card.icon}
            </span>
            <span className="num text-[9.5px] uppercase tracking-[0.18em] text-muted-2">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>
          <div className="mt-3 num text-[34px] font-medium leading-none text-body">{pad(card.value)}</div>
          <div className="mt-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted">{card.label}</div>
          <div className="mt-1 truncate text-[11px] text-muted-2">{card.sub}</div>
        </div>
      ))}
    </section>
  );
}
