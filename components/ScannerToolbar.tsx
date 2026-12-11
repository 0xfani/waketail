"use client";

import { useEffect, useRef } from "react";
import { LayoutGrid, Radar, RefreshCw, Search, Table2 } from "lucide-react";
import { FILTER_TABS, SORT_OPTIONS, type SortKey, type ViewMode } from "@/components/radar-options";
import { formatUtcClock } from "@/lib/format";
import type { RadarFilterId } from "@/types/radar";

export interface ScannerToolbarProps {
  query: string;
  onQuery: (value: string) => void;
  filter: RadarFilterId;
  onFilter: (value: RadarFilterId) => void;
  includeRwa: boolean;
  onIncludeRwa: (value: boolean) => void;
  sort: SortKey;
  onSort: (value: SortKey) => void;
  view: ViewMode;
  onView: (value: ViewMode) => void;
  snapshotIso: string | null;
  visibleCount: number;
  totalCount: number;
  refreshing: boolean;
  onRefresh: () => void;
}

export function ScannerToolbar({
  query,
  onQuery,
  filter,
  onFilter,
  includeRwa,
  onIncludeRwa,
  sort,
  onSort,
  view,
  onView,
  snapshotIso,
  visibleCount,
  totalCount,
  refreshing,
  onRefresh,
}: ScannerToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const active = document.activeElement as HTMLElement | null;
      const typing = active?.tagName === "INPUT" || active?.tagName === "TEXTAREA" || active?.isContentEditable;
      if (typing) return;
      event.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section className="panel rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-accent">
            <Radar size={14} strokeWidth={2.2} />
          </span>
          <h2 className="font-display text-[13px] font-bold tracking-tight text-body">Signal scanner</h2>
          <span className="num rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10px] text-muted">
            {visibleCount}/{totalCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="num text-[10px] uppercase tracking-[0.14em] text-muted">
            Snapshot {formatUtcClock(snapshotIso)} UTC
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="Refresh scan"
            aria-label="Refresh scan"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-line-2 bg-panel-2 text-muted transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
          >
            <RefreshCw size={12} className={refreshing ? "animate-spin" : undefined} />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 xl:flex-row xl:items-center">
        <div className="relative min-w-0 flex-1">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-2" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search tokens…"
            className="w-full rounded-lg border border-line bg-void/60 py-2 pl-8 pr-10 text-[12.5px] text-body outline-none transition-colors placeholder:text-muted-2 focus:border-accent/50"
          />
          <kbd className="num pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line-2 bg-panel-2 px-1.5 py-0.5 text-[9.5px] text-muted-2">
            /
          </kbd>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onFilter(tab.id)}
                aria-pressed={active}
                className={`rounded-lg border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                  active
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-line bg-panel-2 text-muted hover:border-line-2 hover:text-body"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onIncludeRwa(!includeRwa)}
            aria-pressed={includeRwa}
            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors ${
              includeRwa ? "border-accent/60 bg-accent/10 text-accent" : "border-line bg-panel-2 text-muted hover:text-body"
            }`}
            title="Tokenised stocks (Ondo, xStock) are hidden by default"
          >
            <span
              className={`relative h-3.5 w-6 rounded-full transition-colors ${includeRwa ? "bg-accent" : "bg-line-2"}`}
            >
              <span
                className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-void transition-all ${
                  includeRwa ? "left-3" : "left-0.5"
                }`}
              />
            </span>
            Include RWA/Stocks
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2 py-1.5 text-[11.5px] text-muted">
            <span className="sr-only">Sort tokens</span>
            <select
              value={sort}
              onChange={(event) => onSort(event.target.value as SortKey)}
              className="bg-transparent text-[11.5px] text-body outline-none"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id} className="bg-panel text-body">
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center gap-1 rounded-lg border border-line bg-panel-2 p-0.5">
            <button
              type="button"
              onClick={() => onView("table")}
              aria-pressed={view === "table"}
              aria-label="Table view"
              title="Table view"
              className={`flex h-6 w-6 items-center justify-center rounded ${
                view === "table" ? "bg-panel-3 text-accent" : "text-muted hover:text-body"
              }`}
            >
              <Table2 size={12} />
            </button>
            <button
              type="button"
              onClick={() => onView("grid")}
              aria-pressed={view === "grid"}
              aria-label="Grid cards view"
              title="Grid cards view"
              className={`flex h-6 w-6 items-center justify-center rounded ${
                view === "grid" ? "bg-panel-3 text-accent" : "text-muted hover:text-body"
              }`}
            >
              <LayoutGrid size={12} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
