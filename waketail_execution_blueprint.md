# Project Execution Blueprint: Waketail (Long Tail Hackathon MVP)

> **Tagline:** Catch silent accumulation in Solana's long-tail micro-caps before the breakout.  
> **Target Deadline:** 16 Desember 2026, 06:59 WIB (Hard Sprint: 48–60 Jam)  
> **Primary Stack:** Next.js 14+ (App Router), TypeScript, Tailwind CSS, CoinGecko Analyst API, Jupiter Terminal/API, Solana Web3.js, DeepSeek V4.1 Flash 1017:Free  

---

## 1. Agent Role & Operational Rules

Anda bertindak sebagai **Senior Full-Stack & Quantitative Crypto Engineer**. Tugas Anda adalah membangun aplikasi web MVP **Waketail** secara *end-to-end*, bersih, tanpa *placeholder* palsu, dan siap *deploy* (Vercel/Cloudflare).

### Aturan Ketat untuk Agent:
1. **No Mock Data in Production:** Semua metrik harga, volume historis 90 hari, *market cap*, dan kontrak token Solana **wajib** berasal dari respons nyata **CoinGecko Analyst API** (`pro-api.coingecko.com/api/v3`).
2. **Zero-Cost Inference Guardrail:** Gunakan endpoint `DeepSeek V4.1 Flash 1017:Free` untuk ringkasan sinyal AI. Wajib terapkan *caching* (in-memory / KV / local cache TTL 1 jam) agar tidak terkena *rate limit* dan **jangan pernah** membakar saldo API berbayar saat *page reload*.
3. **Resilient API Handling:** Implementasikan *rate-limit queuing*, *exponential backoff*, dan *server-side caching* (Next.js `revalidate: 300`) pada semua panggilan CoinGecko agar dashboard memuat dalam `< 1.5 detik`.
4. **Ship Fast, No Over-Engineering:** Tidak perlu membuat *smart contract* Rust/Anchor baru atau sistem autentikasi database kompleks. Fokus pada kecepatan kalkulasi sinyal, kejelasan visualisasi data historis, dan aksi *on-chain* instan (Jupiter Swap & Meteora LP routing).

---

## 2. Core Architecture & Data Pipeline

```text
[CoinGecko Analyst API]
   ├── 1. /coins/markets?category=solana-ecosystem (Filter: MCap $100k - $10M)
   └── 2. /coins/{id}/market_chart?vs_currency=usd&days=90 (Historical Volume & Price)
          │
          ▼
[Next.js Server Route: /api/radar] (Cached 5 Mins)
   ├── Quantitative Scoring Engine (Dormant Awakening Score & Liquidity Trap Flag)
   └── Batch AI Signal Generator (DeepSeek V4.1 Flash 1017:Free - Cached 1 Hour)
          │
          ▼
[Waketail Pro Terminal UI]
   ├── Radar Feed (Sorted by Awakening Score)
   ├── 90-Day Volume vs Price Sparkline Chart
   └── On-Chain Action Drawer (Jupiter Swap Widget + Meteora Pool Deep-Link + Solscan)
```

---

## 3. Quantitative Logic & Scoring Formula (Core IP)

Agent wajib mengimplementasikan algoritma berikut pada backend `/api/radar` untuk membedakan **Waketail** dari *screener* generik:

### A. Filter Kandidat Long-Tail
* Ekosistem: `solana`
* Market Cap (`market_cap`): `$100,000` hingga `$10,000,000` (menghindari koin raksasa sekaligus menyaring *micro-cap* mati total).
* Total Volume 24h (`total_volume`): Minimal `$15,000`.

### B. Perhitungan Metrik Inti (Dari `/market_chart?days=90`)
1. **Baseline Volume 90-Hari ($V_{\text{base}}$):**
   Hitung rata-rata volume harian dari hari ke-1 hingga hari ke-85 (mengabaikan 5 hari terakhir agar *baseline* tidak terdistorsi lonjakan baru).
2. **Volume Breakout Ratio ($R_{\text{vol}}$):**
   $$R_{\text{vol}} = \frac{V_{\text{24h}}}{V_{\text{base}}}$$
   *(Sinyal kuat jika $R_{\text{vol}} \ge 2.5\times$)*
3. **Price Suppression / Stealth Factor ($S_{\text{price}}$):**
   Perubahan harga 24 jam ($\Delta P_{\text{24h}}$) berada di rentang **$-5\%$ hingga $+18\%$**.
   *Logika:* Jika volume melonjak $3\times$ lipat tetapi harga belum terbang tinggi, artinya terjadi akumulasi diam-diam (*silent accumulation*), bukan *FOMO pump* yang sudah telat.
4. **Dormant Awakening Score ($0 - 100$):**
   * Normalisasi $R_{\text{vol}}$ (bobot 50%)
   * Skor *Stealth Price*—maksimal jika $|\Delta P_{\text{24h}}| < 15\%$ (bobot 30%)
   * Rasio Volume-to-MarketCap ($V_{\text{24h}} / \text{MCap}$) ideal di rentang $0.05 - 0.50$ (bobot 20%)
5. **Liquidity Trap Alert (Risk Flag):**
   * Jika $V_{\text{24h}} / \text{MCap} > 0.80$ dan perubahan harga ekstrem ($> 40\%$), tandai sebagai **`HIGH SLIPPAGE / CHURN RISK`**.
   * Jika $R_{\text{vol}} \ge 2.5$ dan $|\Delta P_{\text{24h}}| \le 15\%$, tandai sebagai **`SILENT ACCUMULATION`** (Badge Hijau) + rekomendasikan **`HIGH LP YIELD OPPORTUNITY`** (karena rasio volume terhadap likuiditas sedang tinggi untuk *Liquidity Provider* di Meteora/Orca).

---

## 4. Step-by-Step Execution Workflow

### Phase 1: Setup & CoinGecko Data Engine (Jam 0–8)
- [ ] Inisialisasi proyek Next.js (TypeScript, Tailwind CSS, Lucide Icons).
- [ ] Konfigurasi `.env.local`:
  ```env
  COINGECKO_API_KEY=your_analyst_key
  COINGECKO_BASE_URL=https://pro-api.coingecko.com/api/v3
  LLM_API_KEY=your_fortytwo_or_openrouter_key
  LLM_BASE_URL=your_endpoint_url
  LLM_MODEL=deepseek-v4.1-flash-1017:free
  ```
- [ ] Buat modul `lib/coingecko.ts` untuk mengambil top 100–150 token kategori `solana-ecosystem` yang masuk kriteria *market cap* long-tail, mengekstrak *contract address* Solana-nya (`platforms.solana`), lalu menarik histori 90 hari untuk 25 kandidat teratas secara paralel (dengan pembatasan *concurrency* 5 *request* per *batch*).
- [ ] Uji endpoint `/api/radar` dan pastikan JSON mengeluarkan skor yang akurat beserta array data grafik 90 hari.

### Phase 2: AI Signal Summarizer & Caching Layer (Jam 8–14)
- [ ] Buat modul `lib/ai-analyst.ts` yang mengirim data terstruktur 1 token (Nama, MCap, $R_{\text{vol}}$, $\Delta P_{\text{24h}}$, dan status sinyal) ke `DeepSeek V4.1 Flash 1017:Free`.
- [ ] Gunakan *system prompt* ketat: hasilkan maksimal **2 kalimat pendek** bergaya analis *on-chain* profesional yang menjelaskan perilaku volume vs harga token tersebut.
- [ ] Simpan hasil ringkasan AI ke dalam *cache* berbasis `token_id` + tanggal agar tidak dipanggil berulang kali.

### Phase 3: Pro Terminal UI & Visualizations (Jam 14–28)
- [ ] Bangun tampilan *dark-mode* profesional (`#09090B` background, aksen hijau emerald `#10B981` untuk sinyal akumulasi, kuning amber `#F59E0B` untuk peringatan).
- [ ] **Header Hero:** Tampilkan logo **Waketail**, tagline *"Catch silent accumulation in Solana's long-tail micro-caps before the breakout"*, serta filter cepat (`All Long-Tail`, `Silent Accumulation`, `LP Yield Gems`, `Trap Alerts`).
- [ ] **Radar Cards / Table:** Tampilkan:
  * Nama Token, Ticker, & *Contract Address* (tombol *copy* instan).
  * **Dormant Awakening Score** (progress bar / badge skor `0-100`).
  * Metrik perbandingan: `90d Avg Vol` vs `24h Vol` (`+340% Breakout`).
  * **Mini Dual-Chart (90 Hari):** Grafik batang volume vs garis harga menggunakan `recharts` atau SVG ringan untuk membuktikan fase *dormant* ke fase *awakening*.
  * **AI Insight Box:** 2 kalimat analisis dari DeepSeek.

### Phase 4: On-Chain Solana Execution Integration (Jam 28–36)
- [ ] Integrasikan **Jupiter Terminal** (atau tombol *instant swap* yang membuka widget Jupiter dengan parameter `outputMint=<SOLANA_CONTRACT_ADDRESS>`).
- [ ] Tambahkan tombol **Provide Liquidity (LP)** yang mengarahkan pengguna langsung ke pencarian pool token tersebut di **Meteora (`app.meteora.ag`)** dan **Orca**, lengkap dengan estimasi rasio *Volume/MCap* sebagai alasan pembukaan posisi LP.
- [ ] Tambahkan tautan verifikasi cepat ke **Solscan** (`solscan.io/token/<ADDRESS>`) dan **RugCheck** (`rugcheck.xyz/tokens/<ADDRESS>`).

### Phase 5: Polish, Deployment & Hackathon Deliverables (Jam 36–48)
- [ ] Deploy ke **Vercel** dan verifikasi seluruh *environment variables* berjalan tanpa *timeout* (pastikan fungsi serverless memakai *caching* agar respons instan).
- [ ] Tulis `README.md` komprehensif di GitHub:
  * Penjelasan masalah (*blindspot* pada token *long-tail* pasca-hype).
  * Penjelasan teknis pemanfaatan **CoinGecko Analyst API** (endpoints `/coins/markets` dan `/market_chart?days=90`).
  * Formula *Dormant Awakening Score*.
- [ ] Rekam video demo **90–120 detik** (tanpa basa-basi):
  * 0:00–0:20: Masalah *screener* biasa vs *long-tail* Solana.
  * 0:20–1:10: Demo *live* Waketail, filter `Silent Accumulation`, bedah grafik 90 hari CoinGecko, dan baca analisis AI.
  * 1:10–1:40: Eksekusi *on-chain* (buka Jupiter Swap & cek rute Meteora LP).
- [ ] Submit ke **Superteam Earn** sebelum **16 Des 2026, 06:59 WIB** & unggah cuitan demo di X.

---

## 5. Initial Prompt for Coding Agent

Salin dan berikan perintah berikut ke **GPT-6-luna** untuk memulai Phase 1 secara langsung:

```text
Baca seluruh spesifikasi di WAKETAIL_EXECUTION_BLUEPRINT.md. 
Kita akan mengeksekusi Phase 1 terlebih dahulu. Buatkan struktur proyek Next.js 14 (App Router, TypeScript, Tailwind CSS) dan tuliskan kode lengkap untuk:
1. `types/radar.ts` (definisi tipe data token, metrik historis 90 hari, dan skor sinyal).
2. `lib/coingecko.ts` (client CoinGecko Analyst API yang mengambil daftar token `solana-ecosystem`, memfilter market cap $100k-$10M, mengambil `platforms.solana` contract address, dan menarik histori 90 hari secara batch paralel dengan rate-limit safety).
3. `lib/scoring.ts` (implementasi rumus Dormant Awakening Score, Volume Breakout Ratio, dan Liquidity Trap Flag sesuai blueprint).
4. `app/api/radar/route.ts` (endpoint API dengan Next.js caching 5 menit).

Pastikan tidak ada kode placeholder atau dummy data. Semua kalkulasi harus murni memproses respons JSON asli dari CoinGecko API.
```