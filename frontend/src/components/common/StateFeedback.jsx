import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

export function LoadingState({ label = "Loading industrial telemetry..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="h-9 w-9 rounded-full border-2 border-slate-700 border-t-[#3B82F6] animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-300">{label}</p>
    </div>
  );
}

export function ChartSkeleton({ heightClass = "h-64" }) {
  return (
    <div className={`w-full ${heightClass} flex flex-col justify-end gap-3 p-2 animate-pulse`}>
      <div className="flex-1 flex items-end gap-3 px-2 pt-4">
        {[42, 68, 54, 82, 61, 90, 48, 74, 63, 86].map((heightPct, idx) => (
          <div
            key={idx}
            className="flex-1 rounded-t-md bg-slate-800/80"
            style={{ height: `${heightPct}%` }}
          />
        ))}
      </div>
      <div className="h-2.5 w-full rounded bg-slate-800/70" />
    </div>
  );
}

export function TableSkeleton({ rows = 5, columns = 6 }) {
  return (
    <div className="p-4 space-y-3 animate-pulse">
      <div className="grid gap-4 pb-2 border-b border-slate-800/80" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-3 rounded bg-slate-800/90" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="grid gap-4 py-2.5 border-b border-slate-800/40 last:border-b-0"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((__, colIdx) => (
            <div
              key={colIdx}
              className="h-3.5 rounded bg-slate-800/70"
              style={{ width: colIdx === 0 ? "70%" : "85%" }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="industrial-card p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div className="space-y-2 w-2/3">
              <div className="h-4 w-3/4 rounded bg-slate-800" />
              <div className="h-3 w-1/2 rounded bg-slate-800/70" />
            </div>
            <div className="h-5 w-16 rounded bg-slate-800" />
          </div>
          <div className="flex gap-2">
            <div className="h-5 w-20 rounded bg-slate-800/70" />
            <div className="h-5 w-20 rounded bg-slate-800/70" />
          </div>
          <div className="h-8 w-full rounded bg-slate-800/60" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = "No records available",
  description = "There is no data matching this view yet.",
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/70 border border-slate-700/60 text-slate-400">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-400">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message = "An error occurred while communicating with the API.",
  onRetry,
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center rounded-xl border border-red-500/25 bg-red-500/5">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-red-500/15 border border-red-500/30 text-red-400">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-red-200">{title}</h3>
      <p className="mt-1 max-w-lg text-xs leading-relaxed text-red-300/80">
        {message}
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-4">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Request
        </button>
      )}
    </div>
  );
}
