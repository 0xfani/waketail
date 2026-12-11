export function RadarHero() {
  return (
    <section className="relative overflow-hidden border-b border-line">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-70" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_38%,rgba(249,115,22,0.10),transparent_58%)]" />

      <div className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:py-14">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="h-px w-7 bg-accent" />
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-accent">
              Solana micro-cap scanner
            </span>
          </div>

          <h1 className="mt-4 font-display text-[42px] font-extrabold leading-[0.95] tracking-[-0.03em] text-body sm:text-6xl">
            Long-tail radar<span className="text-accent">.</span>
          </h1>

          <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-muted">
            Spot quiet accumulation before the breakout. Track unusual volume and flag liquidity traps across
            Solana micro-caps.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-2">
            <span>90-day baseline</span>
            <span className="text-line-2">/</span>
            <span>Volume breakout</span>
            <span className="text-line-2">/</span>
            <span>Trap detection</span>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[360px] shrink-0 lg:mx-0">
          <RadarIllustration />
        </div>
      </div>
    </section>
  );
}

function RadarIllustration() {
  const blips = [
    { x: 214, y: 96, r: 2.6, delay: "0s", tone: "#22c55e" },
    { x: 250, y: 168, r: 2, delay: "0.7s", tone: "#f97316" },
    { x: 132, y: 214, r: 2.3, delay: "1.4s", tone: "#22c55e" },
    { x: 196, y: 236, r: 1.7, delay: "2.1s", tone: "#f5b942" },
    { x: 96, y: 128, r: 1.8, delay: "2.8s", tone: "#22c55e" },
    { x: 236, y: 118, r: 1.4, delay: "3.4s", tone: "#f97316" },
  ];

  return (
    <div className="relative aspect-square w-full">
      <svg viewBox="0 0 320 320" className="h-full w-full" role="img" aria-label="90-day Solana micro-cap radar">
        <defs>
          <radialGradient id="wk-sweep-fill" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#f97316" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* concentric rings */}
        {[46, 82, 118, 152].map((r) => (
          <circle key={r} cx="160" cy="160" r={r} fill="none" stroke="#24221f" strokeWidth="1" />
        ))}
        <circle cx="160" cy="160" r="152" fill="none" stroke="#332f29" strokeWidth="0.6" strokeDasharray="3 6" />

        {/* crosshair */}
        <line x1="160" y1="8" x2="160" y2="312" stroke="#24221f" strokeWidth="0.8" />
        <line x1="8" y1="160" x2="312" y2="160" stroke="#24221f" strokeWidth="0.8" />

        {/* rotating sweep */}
        <g className="radar-sweep">
          <path d="M160 160 L160 8 A152 152 0 0 1 258 78 Z" fill="url(#wk-sweep-fill)" />
          <line x1="160" y1="160" x2="160" y2="8" stroke="#f97316" strokeWidth="1.2" strokeOpacity="0.55" />
        </g>

        {/* centre */}
        <circle cx="160" cy="160" r="2.4" fill="#f97316" />

        {/* blips */}
        {blips.map((blip) => (
          <g
            key={`${blip.x}-${blip.y}`}
            className="radar-blip"
            style={{ animationDelay: blip.delay }}
          >
            <circle cx={blip.x} cy={blip.y} r={blip.r + 3.4} fill={blip.tone} fillOpacity="0.12" />
            <circle cx={blip.x} cy={blip.y} r={blip.r} fill={blip.tone} />
          </g>
        ))}

        {/* corner labels */}
        <text x="10" y="22" fontFamily="var(--font-mono)" fontSize="9" letterSpacing="1.6" fill="#5e5a53">
          90D
        </text>
        <text x="266" y="310" fontFamily="var(--font-mono)" fontSize="9" letterSpacing="1.6" fill="#5e5a53">
          SOL
        </text>
        <text x="10" y="310" fontFamily="var(--font-mono)" fontSize="9" letterSpacing="1.6" fill="#5e5a53">
          MCAP 100K–10M
        </text>
      </svg>
    </div>
  );
}
