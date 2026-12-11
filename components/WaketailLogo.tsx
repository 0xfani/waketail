export interface WaketailMarkProps {
  /** Rendered edge length in px. */
  size?: number;
  /** Extra classes applied to the SVG element. */
  className?: string;
  /** Soft orange halo around the tile. */
  glow?: boolean;
  title?: string;
}

/**
 * Official waketail mark: warm orange rounded tile + black radar glyph
 * (two concentric rings, 45° needle, center blip).
 * Vector source of truth is mirrored in `app/icon.svg`.
 */
export function WaketailMark({ size = 28, className = "", glow = false, title }: WaketailMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={[
        "shrink-0",
        glow ? "drop-shadow-[0_6px_18px_rgba(251,146,60,0.35)]" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <rect width="64" height="64" rx="17" fill="#FB923C" />
      <g fill="none" stroke="#0E0D0C" strokeWidth="4">
        <circle cx="32" cy="32" r="14.6" />
        <circle cx="32" cy="32" r="7" />
      </g>
      <path d="M32 32 40.77 23.23" fill="none" stroke="#0E0D0C" strokeWidth="4" strokeLinecap="round" />
      <circle cx="32" cy="32" r="2.6" fill="#0E0D0C" />
    </svg>
  );
}

export interface WaketailLogoProps {
  markSize?: number;
  className?: string;
  wordmarkClassName?: string;
  glow?: boolean;
  showWordmark?: boolean;
}

/** Mark + `waketail.` wordmark lockup used across navigation and footers. */
export function WaketailLogo({
  markSize = 28,
  className = "",
  wordmarkClassName = "text-[15px] font-extrabold tracking-tight text-body",
  glow = false,
  showWordmark = true,
}: WaketailLogoProps) {
  return (
    <span className={["inline-flex items-center gap-2.5", className].filter(Boolean).join(" ")}>
      <WaketailMark size={markSize} glow={glow} />
      {showWordmark ? (
        <span className={["font-display leading-none", wordmarkClassName].filter(Boolean).join(" ")}>
          waketail<span className="text-accent">.</span>
        </span>
      ) : null}
    </span>
  );
}
