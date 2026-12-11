"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertOctagon, Loader2, RefreshCw } from "lucide-react";
import { MetricCards } from "@/components/MetricCards";
import { RadarHero } from "@/components/RadarHero";
import { ScannerToolbar } from "@/components/ScannerToolbar";
import { SignalTable } from "@/components/SignalTable";
import { TokenDrawer, type BriefState } from "@/components/TokenDrawer";
import { TokenGrid } from "@/components/TokenGrid";
import { matchesFilter, sortValue, type SortKey, type ViewMode } from "@/components/radar-options";
import { TopNav } from "@/components/TopNav";
import type { AiBrief, RadarFilterId, RadarResponse, RadarToken } from "@/types/radar";

type Status = "loading" | "live" | "error";

async function fetchRadar(signal: AbortSignal): Promise<RadarResponse> {
  const response = await fetch("/api/radar", { signal, cache: "no-store" });
  const payload = (await response.json()) as RadarResponse;
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error ?? `Radar request failed (HTTP ${response.status}).`);
  }
  return payload;
}

function TableSkeleton() {
  return (
    <div className="panel overflow-hidden rounded-xl" aria-hidden="true">
      <div className="flex items-center gap-4 border-b border-line bg-panel-2/60 px-4 py-3">
        {[120, 80, 90, 80, 90, 140, 60].map((width, index) => (
          <div key={index} className="skeleton h-2.5 rounded" style={{ width }} />
        ))}
      </div>
      {Array.from({ length: 7 }).map((_, row) => (
        <div key={row} className="flex items-center gap-4 border-b border-line/60 px-4 py-3 last:border-0">
          <div className="skeleton h-7 w-7 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <div className="skeleton h-2.5 w-24 rounded" />
            <div className="skeleton h-2 w-36 rounded" />
          </div>
          <div className="skeleton h-5 w-12 rounded" />
          <div className="skeleton h-2.5 w-16 rounded" />
          <div className="skeleton h-2.5 w-16 rounded" />
          <div className="skeleton h-8 w-[150px] rounded" />
          <div className="skeleton h-4 w-14 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function RadarTerminal() {
  const [data, setData] = useState<RadarResponse | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<RadarFilterId>("all");
  const [includeRwa, setIncludeRwa] = useState(false);
  const [sort, setSort] = useState<SortKey>("score");
  const [view, setView] = useState<ViewMode>("table");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [briefs, setBriefs] = useState<Record<string, AiBrief>>({});
  const [briefStates, setBriefStates] = useState<Record<string, BriefState>>({});
  const [briefErrors, setBriefErrors] = useState<Record<string, string | null>>({});

  const track = useCallback((controller: AbortController, request: Promise<RadarResponse>) => {
    request
      .then((payload) => {
        if (controller.signal.aborted) return;
        setData(payload);
        setError(null);
        setStatus("live");
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Unable to reach /api/radar.");
        setStatus("error");
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    inFlight.current = controller;
    track(controller, fetchRadar(controller.signal));
    return () => controller.abort();
  }, [track]);

  const refresh = useCallback(() => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    setStatus("loading");
    setError(null);
    track(controller, fetchRadar(controller.signal));
  }, [track]);

  const tokens = useMemo(() => data?.tokens ?? [], [data]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return tokens
      .filter((token) => (includeRwa ? true : !token.isRwa))
      .filter((token) => matchesFilter(token, filter))
      .filter((token) => {
        if (!needle) return true;
        return (
          token.name.toLowerCase().includes(needle) ||
          token.symbol.toLowerCase().includes(needle) ||
          token.id.toLowerCase().includes(needle) ||
          (token.contractAddress?.toLowerCase().includes(needle) ?? false)
        );
      })
      .sort((a, b) => sortValue(b, sort) - sortValue(a, sort));
  }, [tokens, includeRwa, filter, query, sort]);

  const selected = useMemo(
    () => tokens.find((token) => token.id === selectedId) ?? null,
    [tokens, selectedId],
  );

  const generateBrief = useCallback(async (token: RadarToken) => {
    setBriefStates((prev) => ({ ...prev, [token.id]: "loading" }));
    setBriefErrors((prev) => ({ ...prev, [token.id]: null }));
    try {
      const response = await fetch("/api/brief", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          tokenId: token.id,
          name: token.name,
          symbol: token.symbol,
          marketCapUsd: token.marketCap,
          volume24hUsd: token.volume24h,
          breakoutRatio: token.score.metrics.breakoutRatio,
          priceChange24hPct: token.score.metrics.priceChange24hPct,
          awakeningScore: token.score.awakening.total,
          signals: token.score.signals,
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : `Brief request failed (HTTP ${response.status}).`;
        throw new Error(message);
      }
      const brief = (payload as { brief?: AiBrief }).brief;
      if (!brief?.text) throw new Error("Brief response was empty.");
      setBriefs((prev) => ({ ...prev, [token.id]: brief }));
      setBriefStates((prev) => ({ ...prev, [token.id]: "ready" }));
    } catch (cause) {
      setBriefErrors((prev) => ({
        ...prev,
        [token.id]: cause instanceof Error ? cause.message : "Brief generation failed.",
      }));
      setBriefStates((prev) => ({ ...prev, [token.id]: "error" }));
    }
  }, []);

  const live = status === "live";
  const sourceLabel = data?.meta.source === "coingecko-pro" ? "CoinGecko Pro" : "CoinGecko";

  return (
    <div className="flex min-h-full flex-col">
      <TopNav live={live} sourceLabel={sourceLabel} />

      <RadarHero />

      <MetricCards tokens={tokens} scoredCount={data?.meta.scoredCount ?? tokens.length} />

      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 space-y-3 px-4 pb-10 sm:px-6">
        <ScannerToolbar
          query={query}
          onQuery={setQuery}
          filter={filter}
          onFilter={setFilter}
          includeRwa={includeRwa}
          onIncludeRwa={setIncludeRwa}
          sort={sort}
          onSort={setSort}
          view={view}
          onView={setView}
          snapshotIso={data?.meta.fetchedAt ?? null}
          visibleCount={visible.length}
          totalCount={tokens.length}
          refreshing={status === "loading"}
          onRefresh={refresh}
        />

        {status === "error" ? (
          <div className="mx-auto mt-6 max-w-xl rounded-xl border border-risk/30 bg-risk/5 p-6 text-center">
            <AlertOctagon className="mx-auto text-risk" size={26} />
            <h2 className="mt-3 font-display text-[15px] font-bold text-body">Radar feed unavailable</h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{error}</p>
            <p className="mt-2 font-mono text-[10.5px] leading-relaxed text-muted-2">
              Check COINGECKO_API_KEY / COINGECKO_BASE_URL in .env.local.
            </p>
            <button
              type="button"
              onClick={refresh}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/20"
            >
              <RefreshCw size={13} />
              Retry scan
            </button>
          </div>
        ) : !data ? (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 rounded-lg border border-line bg-panel/60 px-4 py-2.5 text-[12px] text-muted">
              <Loader2 size={13} className="animate-spin text-accent" />
              Scanning Solana long-tail candidates — pulling 90-day history for up to 50 tokens…
            </div>
            <TableSkeleton />
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-2 bg-panel/40 px-6 py-14 text-center">
            <p className="text-sm text-body">No token matches these filters.</p>
            <p className="mt-1 text-[12px] text-muted">
              Try clearing the search, switching to <span className="text-accent">All signals</span>, enabling{" "}
              <span className="text-accent">Include RWA/Stocks</span>, or widening the scan.
            </p>
          </div>
        ) : view === "table" ? (
          <SignalTable tokens={visible} onSelect={(token) => setSelectedId(token.id)} />
        ) : (
          <TokenGrid tokens={visible} onSelect={(token) => setSelectedId(token.id)} />
        )}

        {data && data.meta.warnings.length > 0 && (
          <details className="rounded-lg border border-line bg-panel/60 px-3 py-2 text-[11px] text-muted">
            <summary className="cursor-pointer text-muted">
              Data warnings ({data.meta.warnings.length}) · scanned {data.meta.scoredCount} / screened{" "}
              {data.meta.screenedCount} · revalidate {data.meta.revalidateSeconds}s
            </summary>
            <ul className="mt-2 space-y-1">
              {data.meta.warnings.map((warning) => (
                <li key={warning} className="font-mono text-[10.5px] leading-relaxed">
                  {warning}
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>

      <footer className="border-t border-line px-4 py-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-muted-2">
          <span>
            waketail<span className="text-accent">.</span> · CoinGecko{" "}
            {data?.meta.source === "coingecko-pro" ? "Pro" : "Demo"} API · 90d market_chart
          </span>
          <span>Score = volume breakout 50 · stealth price 30 · turnover 20 — not financial advice</span>
        </div>
      </footer>

      <TokenDrawer
        token={selected}
        onClose={() => setSelectedId(null)}
        brief={selected ? briefs[selected.id] ?? null : null}
        briefState={selected ? briefStates[selected.id] ?? "idle" : "idle"}
        briefError={selected ? briefErrors[selected.id] ?? null : null}
        onGenerate={generateBrief}
      />
    </div>
  );
}
