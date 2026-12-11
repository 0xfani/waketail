import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "waketail — Long-tail radar. Solana micro-cap anomaly & liquidity scanner.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const [extraBold, medium, markSvg] = await Promise.all([
  readFile(join(process.cwd(), "assets", "PlusJakartaSans-ExtraBold.ttf")),
  readFile(join(process.cwd(), "assets", "PlusJakartaSans-Medium.ttf")),
  readFile(join(process.cwd(), "app", "icon.svg"), "utf8"),
]);

const markSrc = `data:image/svg+xml;base64,${Buffer.from(markSvg).toString("base64")}`;

const COLS = [120, 240, 360, 480, 600, 720, 840, 960, 1080];
const ROWS = [210, 420, 630];

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflow: "hidden",
          backgroundColor: "#0E0D0C",
          color: "#E9E5DF",
          fontFamily: "Plus Jakarta Sans",
          padding: "62px 72px 58px",
        }}
      >
        {/* blueprint grid */}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, display: "flex" }}>
          {COLS.map((x) => (
            <div
              key={`c${x}`}
              style={{ position: "absolute", top: 0, left: x, width: 1, height: 630, backgroundColor: "rgba(233,229,223,0.045)" }}
            />
          ))}
          {ROWS.map((y) => (
            <div
              key={`r${y}`}
              style={{ position: "absolute", top: y, left: 0, width: 1200, height: 1, backgroundColor: "rgba(233,229,223,0.045)" }}
            />
          ))}
        </div>

        {/* radar sweep rings, upper right */}
        <div style={{ position: "absolute", top: -140, left: 810, width: 700, height: 700, display: "flex" }}>
          {[520, 380, 240].map((d, i) => (
            <div
              key={d}
              style={{
                position: "absolute",
                top: (700 - d) / 2,
                left: (700 - d) / 2,
                width: d,
                height: d,
                borderRadius: 9999,
                border: `1px solid rgba(251,146,60,${0.16 - i * 0.025})`,
                display: "flex",
              }}
            />
          ))}
        </div>

        {/* top accent hairline */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: 1200,
            height: 3,
            display: "flex",
            backgroundImage: "linear-gradient(90deg, #FB923C 0%, #F97316 38%, rgba(14,13,12,0) 100%)",
          }}
        />

        {/* brand lockup */}
        <div style={{ display: "flex", alignItems: "center", gap: 18, position: "relative" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markSrc} width={72} height={72} alt="" />
          <div style={{ display: "flex", alignItems: "baseline", fontSize: 44, fontWeight: 800, letterSpacing: "-0.035em" }}>
            <div style={{ display: "flex" }}>waketail</div>
            <div
              style={{
                display: "flex",
                width: 7,
                height: 7,
                marginLeft: 3,
                marginBottom: 4,
                borderRadius: 9999,
                backgroundColor: "#F97316",
              }}
            />
          </div>
        </div>

        {/* headline block */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 92, position: "relative" }}>
          <div style={{ display: "flex", alignItems: "flex-end", fontSize: 96, fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1 }}>
            <div style={{ display: "flex" }}>Long-tail radar</div>
            <div
              style={{
                display: "flex",
                width: 15,
                height: 15,
                marginLeft: 6,
                marginBottom: 17,
                borderRadius: 9999,
                backgroundColor: "#FB923C",
              }}
            />
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 34,
              fontWeight: 500,
              letterSpacing: "-0.01em",
              color: "#8A857D",
              maxWidth: 780,
              lineHeight: 1.25,
            }}
          >
            Solana Micro-Cap Anomaly &amp; Liquidity Scanner
          </div>
        </div>

        <div style={{ display: "flex", flexGrow: 1 }} />

        {/* chips */}
        <div style={{ display: "flex", gap: 12, position: "relative" }}>
          {["UNUSUAL VOLUME", "LIQUIDITY TRAPS", "EARLY ACCUMULATION"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "9px 18px",
                borderRadius: 9999,
                border: "1px solid #332F29",
                backgroundColor: "#151412",
                fontSize: 15,
                letterSpacing: "0.14em",
                color: "#8A857D",
              }}
            >
              {label}
            </div>
          ))}
        </div>

        {/* footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 34,
            paddingTop: 24,
            borderTop: "1px solid #24221F",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 16, letterSpacing: "0.26em", color: "#F97316" }}>
            <div style={{ display: "flex", width: 8, height: 8, borderRadius: 9999, backgroundColor: "#22C55E" }} />
            SOLANA · MICRO-CAP SCANNER
          </div>
          <div style={{ display: "flex", fontSize: 15, letterSpacing: "0.16em", color: "#5E5A53" }}>VOLUME × LIQUIDITY</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Plus Jakarta Sans", data: extraBold, style: "normal", weight: 800 },
        { name: "Plus Jakarta Sans", data: medium, style: "normal", weight: 500 },
      ],
    },
  );
}
