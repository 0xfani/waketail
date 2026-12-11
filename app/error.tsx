"use client";

import { AlertOctagon, RefreshCw } from "lucide-react";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-xl border border-risk/30 bg-risk/5 p-6 text-center">
        <AlertOctagon className="mx-auto text-risk" size={28} />
        <h1 className="mt-3 font-display text-lg font-bold tracking-tight text-body">waketail terminal crashed</h1>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
          A render error interrupted the radar feed. The data engine itself is unaffected.
        </p>
        <pre className="num mt-3 max-h-32 overflow-auto rounded-lg border border-line bg-void/80 p-2.5 text-left text-[10.5px] text-muted">
          {error.message}
          {error.digest ? `\n\ndigest: ${error.digest}` : ""}
        </pre>
        <button
          type="button"
          onClick={reset}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-medium text-accent hover:bg-accent/20"
        >
          <RefreshCw size={13} />
          Reload terminal
        </button>
      </div>
    </div>
  );
}
