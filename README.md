# Waketail — Long-tail radar

**Catch silent accumulation in Solana's long-tail micro-caps before the breakout.**

Waketail is a quantitative scanner for Solana tokens that most screeners ignore: the $100K–$10M
market-cap long tail, where volume can multiply overnight while price barely moves. Instead of
ranking coins by hype, Waketail scores **the divergence between 24h volume and 90-day baseline
volume**, then flags the two things that actually matter before an entry — *quiet accumulation*
and *liquidity traps*.

Built for the Superteam "Long Tail" hackathon. Next.js 16 (App Router), TypeScript, Tailwind CSS v4.

![Waketail social card](docs/og-card.png)

---

## Table of contents

- [The problem](#the-problem)
- [The solution](#the-solution)
- [How it works](#how-it-works)
- [The Dormant Awakening Score](#the-dormant-awakening-score)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [Deployment (Vercel)](#deployment-vercel)
- [Project structure](#project-structure)
- [Limitations & disclaimer](#limitations--disclaimer)
- [License](#license)

---

## The problem

Every screener tracks the same 200 tokens. Meanwhile, the interesting Solana setups happen below
them, in the long tail:

| Blindspot | What it costs you |
| --- | --- |
| **Screener ranking is hype-based** | By the time a token shows up "trending", 24h volume is already 5–10× baseline and price has repriced. The move is over. |
| **No baseline, only snapshots** | A `$400K` volume number is meaningless without the token's own 90-day average. Is that +900% or just Tuesday? |
| **Volume ≠ accumulation** | A 24h spike can be silent accumulation, or wash trading / churn that will nuke you on the way out. Charts alone don't separate the two. |
| **Liquidity is invisible** | Micro-cap moves are dominated by slippage and pool depth, not price. A "breakout" on a thin pool is a trap, not an opportunity. |

## The solution

Waketail pulls **90 days of daily volume and price history** for every long-tail candidate from the
CoinGecko Analyst (Pro) API, then computes each token against **its own baseline**:

1. **Volume breakout ratio** (`V_24h / V_base`) — is today genuinely abnormal for *this* token?
2. **Price suppression** — did price stay flat while volume exploded? That's accumulation; a pump
   that already repriced is not.
3. **Turnover** (`V_24h / market cap`) — is the volume supported by realistic liquidity, or is the
   whole cap trading hands in a day (churn risk)?
4. **Liquidity-trap classification** — separates `SILENT_ACCUMULATION` from
   `HIGH_SLIPPAGE_CHURN_RISK` with explicit, auditable thresholds.
5. **A two-sentence AI brief per token** — an on-chain analyst voice that explains volume-vs-price
   behaviour using only the computed facts, never a price prediction.

Everything is deterministic and reproducible: the score is arithmetic you can re-derive from the
raw CoinGecko payloads. The LLM is a narrator, never the scorer.

---

## How it works

```text
CoinGecko Analyst Pro API
├── GET /coins/markets?category=solana-ecosystem&order=volume_desc&per_page=250
│     → screen: $100K ≤ market cap ≤ $10M, 24h volume ≥ $15K
├── GET /coins/list?include_platform=true          (cached 24h in-process)
│     → resolve the Solana mint (platforms.solana) for Jupiter / Meteora / Solscan links
└── GET /coins/{id}/market_chart?vs_currency=usd&days=90   (batched, 5 concurrent)
          │
          ▼
lib/coingecko.ts  ── daily aggregation (UTC day buckets, rolling-24h volume = last sample)
          │
          ▼
app/api/radar/route.ts        Zod-validated response · Cache-Control s-maxage=300, SWR 60
          │
          ├── lib/scoring.ts  →  Dormant Awakening Score, signals, liquidity-trap flag
          └── sort by score    →  top 50 candidates
                    │
                    ▼
Waketail terminal UI (app/page.tsx → components/RadarTerminal.tsx)
├── Radar feed: leaderboard table / grid, filters, search, sort, RWA toggle
├── Dual 90-day chart: volume bars under price line (components/TrendSpark.tsx)
├── Token drawer: score breakdown, trap reasons, contract copy, verification links
├── AI Signal Brief: POST /api/brief → LLM (or rule-based fallback)
└── Execution routing: Jupiter swap · Meteora pools · Orca · Solscan · RugCheck
```

### Data integrity details

- `market_chart` volumes are **rolling 24h figures per sample** (hourly on the Pro 90-day window).
  They are aggregated by taking the **last sample of each UTC day**, never summed — summing would
  inflate the baseline by ~24×.
- The volume baseline deliberately **excludes the last 5 days** (days 86–90) so a fresh spike can
  never contaminate the baseline it is being measured against.
- Partial failures are never silently hidden: `Promise.allSettled` per batch, and every dropped
  token lands in `meta.warnings`.
- Tokens with fewer than 85 daily buckets are still scored, but tagged `INSUFFICIENT_DATA` and
  marked provisional.
- The payload reports its own provenance in `meta`: source (`coingecko-pro` vs `coingecko`),
  `fetchedAt`, `revalidateSeconds`, screened vs scored counts, and warnings.

---

## The Dormant Awakening Score

A 0–100 score with three weighted components (`types/radar.ts` → `SCORE_WEIGHTS`):

| Component | Weight | Formula | Saturation point |
| --- | --- | ---: | --- |
| **Volume breakout** | 50 | `min(R_vol / 5, 1) × 50` where `R_vol = V_24h / V_base` | 5× baseline = full marks |
| **Stealth price** | 30 | `max(1 − |ΔP_24h| / 15, 0) × 30` | flat price = 30 pts, ±15% = 0 |
| **Turnover** | 20 | `V_24h / MCap` inside `0.05 – 0.50` = full; linear falloff outside | `0.05–0.50` ideal band |

`V_base` = mean daily volume of days **1…85** of the 90-day window.

**Grade / label mapping**

| Score | Grade | Label |
| --- | :---: | --- |
| ≥ 80 | A | High Awakening |
| 65–79 | B | Awakening |
| 45–64 | C | Watch |
| < 45 | D | Dormant |

**Signal tags** (`lib/scoring.ts` → `scoreToken`)

| Signal | Condition | Meaning |
| --- | --- | --- |
| `SILENT_ACCUMULATION` | `R_vol ≥ 2.5` **and** `|ΔP_24h| ≤ 15%` | Volume multiplied while price stayed suppressed — the core Waketail setup. |
| `HIGH_LP_YIELD_OPPORTUNITY` | same as above | High turnover on a quiet token also implies fee-heavy pools for LPs (Meteora / Orca). |
| `HIGH_SLIPPAGE_CHURN_RISK` | `V_24h / MCap > 0.80` **and** `|ΔP_24h| > 40%` | Nearly the entire cap traded in 24h with an extreme move — slippage and exit-liquidity risk. |
| `ELEVATED_CHURN` (watch) | one of the two trap conditions | Early warning; not a hard fail. |
| `WATCHLIST` | no other signal, sufficient history | Baseline is normal — nothing to act on yet. |
| `INSUFFICIENT_DATA` | `dayCount < 85` | Score is provisional. |

All thresholds live in one place — `SCORING_THRESHOLDS` and `LONG_TAIL_FILTER` in `types/radar.ts` —
so the scoring model can be re-tuned without touching the pipeline.

---

## Features

**Scanner**
- **CoinGecko Analyst Pro, 90-day history** — real 90-day daily price + volume per candidate, with
  server-side caching (`revalidate: 300`) and `s-maxage=300` headers so a reload never burns API
  quota.
- **Rate-safe batching** — 5 concurrent `market_chart` calls with an inter-batch pause; automatically
  degrades to 1 concurrent + 2.1s pacing when pointed at the free Demo host.
- **Long-tail universe** — `solana-ecosystem` category, `$100K–$10M` market cap, `$15K` minimum 24h
  volume, top 50 candidates scored by volume; ~20% of the scan is reserved for tokenised
  equities/RWAs, surfaced through an opt-in **Include RWA / stocks** toggle.
- **Signal filters** — `All signals`, `Silent Accumulation`, `LP Yield Gems`, `Trap Alerts`, plus
  client-side search and sorting (score / breakout ratio / 24h volume / 24h move).
- **Two view modes** — dense leaderboard table and a card grid, both with the dual 90-day spark.
- **Snapshot honesty** — the toolbar shows the exact snapshot timestamp and visible/total counts.

**Analysis**
- **Dormant Awakening Score** with a visible component breakdown (volume / stealth / turnover), not
  a black-box number.
- **Liquidity Trap detection** with human-readable reasons, e.g. *"24h volume is 118.4% of market
  cap"* / *"24h price move is -46.2%"*.
- **AI Signal Brief** — maximum two sentences, temperature 0.2, 120-token cap, 15s timeout, strict
  system prompt that forbids price predictions. If the LLM is unconfigured, rate-limited, or
  returns garbage, the endpoint falls back to a deterministic rule-based brief built from the same
  metrics, so the UI never shows an empty panel. The response reports which model produced it
  (`brief.model` = model id or `rule-based`).

**Execution routing** (every link is derived from the token's Solana mint)
- **Jupiter** — instant swap deep link (`jup.ag/swap/SOL-<mint>`).
- **Meteora** — pool search for the mint (`app.meteora.ag/pools?search=<mint>`).
- **Orca** — pool search (`orca.so/search?query=<mint>`).
- **Solscan** — mint verification (`solscan.io/token/<mint>`).
- **RugCheck** — contract risk report (`rugcheck.xyz/tokens/<mint>`).
- One-click contract-address copy in the drawer.

**Brand & polish**
- Editorially dark UI (`#0E0D0C`), warm-orange accent (`#F97316` / `#FB923C`), emerald signal green.
- Responsive from 360px to 1440px, `prefers-reduced-motion` respected across every animation.
- Vector brand mark as `app/icon.svg` (plus a 6-frame `favicon.ico`), and a generated 1200×630
  OpenGraph card at `app/opengraph-image.tsx`.

---

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | **Next.js 16.5** — App Router, React Server Components, Cache Components, Turbopack |
| Language | **TypeScript 5** (strict) |
| Styling | **Tailwind CSS v4** (`@theme` tokens, custom utilities in `app/globals.css`) |
| Charts | Hand-built responsive SVG (`TrendSpark` dual volume/price, `RadarHero`) |
| Validation | **Zod 4** — API query/body schemas and response contract checks |
| Icons | **Lucide React** |
| Data | **CoinGecko Analyst Pro API** (`/coins/markets`, `/coins/{id}/market_chart`, `/coins/list`) |
| AI | Any OpenAI-compatible chat-completions endpoint (default model `deepseek-v4.1-flash-1017:free`) |
| Fonts | Plus Jakarta Sans (display), Inter (body), JetBrains Mono (numerals) via `next/font` |
| Social | `next/og` `ImageResponse` with bundled Plus Jakarta Sans TTFs in `assets/` |

No database, no auth, no smart contracts — the entire product is a deterministic quant pipeline plus
an execution layer that hands off to Solana's existing venues.

---

## Local development

**Prerequisites:** Node.js 20+ and npm. A CoinGecko API key (Analyst/Pro recommended; the free Demo
key works but scans the universe one token per request).

```bash
# 1. install
npm install

# 2. configure
cp .env.example .env.local
#    → fill COINGECKO_API_KEY + COINGECKO_BASE_URL
#    → optionally add LLM_API_KEY / LLM_BASE_URL / LLM_MODEL for AI briefs

# 3. run
npm run dev          # http://localhost:3000
```

Quality gates (all green on the submitted commit):

```bash
npm run typecheck    # next typegen && tsc --noEmit
npm run lint         # eslint
npm run build        # production build (also prerenders /icon.svg and /opengraph-image)
```

> A full cold scan is ~50 `market_chart` calls. Expect the first load to take several seconds on the
> Pro tier and noticeably longer on the Demo tier; subsequent loads inside the 5-minute cache window
> return instantly.

## Environment variables

| Variable | Required | Purpose |
| --- | :---: | --- |
| `COINGECKO_API_KEY` | ✅ | Sent as `x-cg-pro-api-key` for `pro-api.coingecko.com`, or `x-cg-demo-api-key` for `api.coingecko.com`. The host in `COINGECKO_BASE_URL` decides the header. |
| `COINGECKO_BASE_URL` | ✅ | `https://pro-api.coingecko.com/api/v3` (Analyst/Pro) or `https://api.coingecko.com/api/v3` (Demo). |
| `LLM_API_KEY` | — | OpenAI-compatible key. Without it, briefs fall back to rule-based text. |
| `LLM_BASE_URL` | — | Base URL of the chat-completions endpoint (`/chat/completions` is appended if missing). |
| `LLM_MODEL` | — | Defaults to `deepseek-v4.1-flash-1017:free`. |
| `NEXT_PUBLIC_SITE_URL` | — | Canonical origin for absolute OG/Twitter image URLs (falls back to the Vercel production URL, then `localhost:3000`). |

`.env*` is git-ignored with only `.env.example` allow-listed — **never commit real keys**.

---

## API reference

### `GET /api/radar`

| Query | Type | Default | Notes |
| --- | --- | --- | --- |
| `limit` | int 1–50 | `50` | Max tokens returned. |
| `filter` | `all` \| `silent` \| `lp` \| `trap` | `all` | Server-side signal filter. |

Returns `{ ok, meta, tokens[] }`. Each token carries `score.awakening` (total, breakdown, grade,
label), `score.metrics` (baseline volume, breakout ratio/pct, turnover, peak, volatility),
`score.signals[]`, `score.liquidityTrap` (severity, code, reasons), the full 90-day `history`, and
pre-built `links`. Responses are validated against a Zod contract before being sent; a contract
violation returns `502` rather than corrupt data. An upstream CoinGecko `429` surfaces as `503` so
clients back off instead of hammering the quota.

```bash
curl -s "http://localhost:3000/api/radar?filter=silent&limit=5" | jq '.meta, .tokens[0].score.signals'
```

### `POST /api/brief`

Zod-validated body: `{ tokenId, name, symbol, marketCapUsd, volume24hUsd, breakoutRatio,
priceChange24hPct, awakeningScore, signals[] }`. Returns
`{ ok, tokenId, brief: { text, model, generatedAt, cached, error? } }` — max two sentences, no price
predictions. `Cache-Control: no-store`; generation happens on demand from the token drawer.

---

## Deployment (Vercel)

1. Push the repo and import it in Vercel (framework preset: **Next.js**, no build overrides needed).
2. Add the environment variables above to **Production** (and Preview, if you want preview scans).
   `COINGECKO_API_KEY` is server-side only — it is never exposed to the client bundle.
3. Deploy. `metadataBase` resolves automatically from `VERCEL_PROJECT_PRODUCTION_URL`, so
   `og:image` points at the generated `/opengraph-image` card without extra configuration.
4. Verify: `/api/radar` returns `ok: true`, the tab icon is the Waketail mark, and
   `/opengraph-image` renders the 1200×630 card.

The radar route is cached at the edge (`s-maxage=300`, `stale-while-revalidate=60`), so traffic
spikes do not multiply CoinGecko calls.

---

## Project structure

```text
app/
├── api/radar/route.ts        # screened + scored feed (Zod in/out, edge-cacheable)
├── api/brief/route.ts        # AI signal brief (LLM with rule-based fallback)
├── icon.svg                  # vector brand mark (favicon / app icon)
├── favicon.ico               # 16→256px raster of the same mark
├── opengraph-image.tsx       # generated 1200×630 social card
├── layout.tsx                # fonts, metadata, metadataBase
└── page.tsx → RadarTerminal
components/
├── RadarTerminal.tsx         # data orchestration, filters, drawer state
├── TopNav.tsx                # nav with WaketailLogo
├── WaketailLogo.tsx          # shared mark + wordmark
├── RadarHero.tsx             # hero + animated radar
├── MetricCards.tsx           # universe-level stats
├── ScannerToolbar.tsx        # search, filters, sort, view, RWA toggle, snapshot
├── SignalTable.tsx           # leaderboard rows
├── TokenGrid.tsx             # card grid
├── TrendSpark.tsx            # dual 90-day volume/price SVG
├── TokenDrawer.tsx           # detail: breakdown, trap reasons, brief, execution links
└── radar-options.ts          # filter/sort/risk presentation helpers
lib/
├── coingecko.ts              # API client, daily aggregation, batched history pull
├── scoring.ts                # Dormant Awakening Score, signals, trap flags, links
├── rwa.ts                    # tokenised-equity heuristics
└── format.ts                 # USD / percent / compact formatters
types/radar.ts                # single source of truth: raw payloads → metrics → score → API
assets/                       # Plus Jakarta Sans TTFs used by next/og
```

---

## Limitations & disclaimer

- **Data, not advice.** Every number is derived from CoinGecko public market data; Waketail does not
  read on-chain pools directly. Slippage estimates are proxies from volume/market-cap turnover, not
  a quote.
- **Micro-cap data is noisy.** Low-liquidity tokens can report distorted volumes to aggregators.
  The trap flag exists precisely to surface that; `INSUFFICIENT_DATA` is shown rather than guessed.
- **AI briefs are descriptive, never predictive** — hard-capped to two sentences and forbidden from
  recommending trades. They are not cached, so each drawer open is one inference call.
- **Not financial advice.** Do your own research; micro-caps can go to zero.

Built for the Superteam "Long Tail" hackathon. PRs and threshold-tuning discussions welcome.
