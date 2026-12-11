import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "waketail · Long-tail radar",
  description:
    "Spot quiet accumulation before the breakout. Track unusual volume and flag liquidity traps across Solana micro-caps.",
  applicationName: "waketail",
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  keywords: ["Solana", "micro-cap", "on-chain analytics", "CoinGecko", "volume breakout", "liquidity"],
  openGraph: {
    title: "waketail · Long-tail radar",
    description:
      "Spot quiet accumulation before the breakout. Track unusual volume and flag liquidity traps across Solana micro-caps.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "waketail · Long-tail radar",
    description: "Spot quiet accumulation before the breakout.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-void text-body">
        <div aria-hidden="true" className="wk-ambient" />
        <div className="wk-content">{children}</div>
      </body>
    </html>
  );
}
