import { Check, CheckCircle2, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDateTime } from "../../utils/formatters";
import StatusBadge from "../common/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../common/StateFeedback";

export default function AlertsTable({
  alerts = [],
  machineNameMap = {},
  loading = false,
  error = "",
  onRetry,
  onUpdateStatus,
  updatingAlertId = null,
  emptyTitle = "No alerts found",
  emptyDescription = "All monitored industrial assets are operating within expected thresholds.",
}) {
  if (loading) {
    return <LoadingState label="Fetching alert queue..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Failed to load alerts"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (alerts.length === 0) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <th className="py-3 px-4">Alert ID</th>
            <th className="py-3 px-4">Machine</th>
            <th className="py-3 px-4">Severity</th>
            <th className="py-3 px-4">Message</th>
            <th className="py-3 px-4">Status</th>
            <th className="py-3 px-4">Timestamp</th>
            <th className="py-3 px-4 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70 text-xs">
          {alerts.map((alert) => {
            const machineName =
              machineNameMap[alert.machine_id] || `Machine #${alert.machine_id}`;
            const isUpdating = updatingAlertId === alert.id;

            return (
              <tr
                key={alert.id}
                className="hover:bg-slate-800/30 transition-colors"
              >
                <td className="py-3.5 px-4 font-mono font-medium text-slate-300 whitespace-nowrap">
                  ALT-{String(alert.id).padStart(4, "0")}
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <Link
                    to={`/machines/${alert.machine_id}`}
                    className="font-medium text-[#38BDF8] hover:underline"
                  >
                    {machineName}
                  </Link>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <StatusBadge value={alert.severity} showDot={false} />
                </td>
                <td className="py-3.5 px-4 text-slate-200 max-w-md">
                  <p className="line-clamp-2">{alert.message}</p>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  <StatusBadge value={alert.status} />
                </td>
                <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                  {formatDateTime(alert.created_at)}
                </td>
                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                  {alert.status === "RESOLVED" ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500/70" />
                      Closed
                    </span>
                  ) : (
                    <div className="inline-flex items-center gap-2">
                      {alert.status === "OPEN" && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            onUpdateStatus(alert.id, "ACKNOWLEDGED")
                          }
                          className="rounded-md bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50 transition-colors"
                        >
                          {isUpdating ? "..." : "Acknowledge"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => onUpdateStatus(alert.id, "RESOLVED")}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 transition-colors"
                      >
                        <Check className="h-3 w-3" />
                        {isUpdating ? "..." : "Resolve"}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
