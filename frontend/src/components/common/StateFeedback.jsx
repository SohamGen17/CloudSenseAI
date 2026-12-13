import { AlertTriangle, Inbox, RefreshCw } from "lucide-react";

export function LoadingState({ label = "Loading industrial telemetry..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="h-9 w-9 rounded-full border-2 border-slate-700 border-t-[#3B82F6] animate-spin mb-3" />
      <p className="text-sm font-medium text-slate-300">{label}</p>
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
