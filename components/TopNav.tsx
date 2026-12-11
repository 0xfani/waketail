import { WaketailLogo } from "@/components/WaketailLogo";

function SolanaMark() {
  return (
    <svg viewBox="0 0 20 20" className="h-3 w-3" aria-hidden="true">
      <defs>
        <linearGradient id="wk-sol" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9945ff" />
          <stop offset="100%" stopColor="#19fb9b" />
        </linearGradient>
      </defs>
      <path d="M4.6 12.9c.1-.1.3-.2.5-.2h11.3c.3 0 .5.4.2.6l-2.1 2.1c-.1.1-.3.2-.5.2H2.7c-.3 0-.5-.4-.2-.6l2.1-2.1Z" fill="url(#wk-sol)" />
      <path d="M4.6 4.6c.1-.2.3-.2.5-.2h11.3c.3 0 .5.4.2.6l-2.1 2.1c-.1.1-.3.2-.5.2H2.7c-.3 0-.5-.4-.2-.6l2.1-2.1Z" fill="url(#wk-sol)" />
      <path d="M15.4 8.7c-.1-.1-.3-.2-.5-.2H3.6c-.3 0-.5.4-.2.6l2.1 2.1c.2.1.3.2.5.2h11.3c.3 0 .5-.4.2-.6l-2.1-2.1Z" fill="url(#wk-sol)" />
    </svg>
  );
}

export interface TopNavProps {
  live: boolean;
  sourceLabel: string;
}

export function TopNav({ live, sourceLabel }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-void/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <WaketailLogo
            markSize={28}
            glow
            wordmarkClassName="text-[15px] font-extrabold tracking-tight text-body"
          />
          <span className="hidden h-4 w-px bg-line-2 sm:block" />
          <span className="hidden font-mono text-[9.5px] uppercase tracking-[0.24em] text-muted sm:block">
            Market intelligence
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full border border-line-2 bg-panel px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.18em] text-muted sm:inline-flex">
            <SolanaMark />
            Solana
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9.5px] uppercase tracking-[0.18em] ${
              live
                ? "border-signal/30 bg-signal/10 text-signal"
                : "border-line-2 bg-panel text-muted"
            }`}
          >
            <span className={`live-dot h-1.5 w-1.5 rounded-full ${live ? "bg-signal" : "bg-muted-2"}`} />
            {live ? `${sourceLabel} live` : "connecting"}
          </span>
        </div>
      </div>
    </header>
  );
}
