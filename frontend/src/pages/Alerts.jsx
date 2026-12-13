import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import { useOutletContext } from "react-router-dom";
import { getAlerts, updateAlertStatus } from "../api/alertApi";
import { extractApiError } from "../api/axios";
import { getMachines } from "../api/machineApi";
import AlertsTable from "../components/alerts/AlertsTable";
import KpiCard from "../components/common/KpiCard";
import PageHeader from "../components/layout/PageHeader";

const STATUS_FILTERS = ["ALL", "OPEN", "ACKNOWLEDGED", "RESOLVED"];

export default function Alerts() {
  const { refreshGlobalAlerts } = useOutletContext() || {};

  const [alerts, setAlerts] = useState([]);
  const [machines, setMachines] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [machineFilter, setMachineFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingAlertId, setUpdatingAlertId] = useState(null);

  const fetchAlertsData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [alertsRes, machinesRes] = await Promise.all([
        getAlerts(),
        getMachines(),
      ]);
      setAlerts(alertsRes?.alerts || []);
      setMachines(Array.isArray(machinesRes) ? machinesRes : []);
    } catch (err) {
      setError(extractApiError(err, "Failed to retrieve alerts."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAlertsData();
  }, [fetchAlertsData]);

  const machineNameMap = useMemo(() => {
    const map = {};
    for (const machine of machines) {
      map[machine.id] = machine.name;
    }
    return map;
  }, [machines]);

  const counts = useMemo(() => {
    let open = 0;
    let acknowledged = 0;
    let resolved = 0;
    for (const alert of alerts) {
      if (alert.status === "OPEN") open += 1;
      else if (alert.status === "ACKNOWLEDGED") acknowledged += 1;
      else if (alert.status === "RESOLVED") resolved += 1;
    }
    return {
      total: alerts.length,
      open,
      acknowledged,
      resolved,
    };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alerts.filter((alert) => {
      if (statusFilter !== "ALL" && alert.status !== statusFilter) {
        return false;
      }
      if (
        machineFilter !== "ALL" &&
        String(alert.machine_id) !== String(machineFilter)
      ) {
        return false;
      }
      if (q) {
        const machineName = (
          machineNameMap[alert.machine_id] || ""
        ).toLowerCase();
        return (
          alert.message.toLowerCase().includes(q) ||
          machineName.includes(q) ||
          String(alert.id).includes(q)
        );
      }
      return true;
    });
  }, [alerts, statusFilter, machineFilter, searchQuery, machineNameMap]);

  async function handleStatusUpdate(alertId, status) {
    setUpdatingAlertId(alertId);
    try {
      await updateAlertStatus(alertId, status);
      toast.success(`Alert #${alertId} marked as ${status.toLowerCase()}`);
      await Promise.all([
        fetchAlertsData(),
        typeof refreshGlobalAlerts === "function"
          ? refreshGlobalAlerts()
          : Promise.resolve(),
      ]);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update alert status"));
    } finally {
      setUpdatingAlertId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Incident Response"
        title="Alert Management Center"
        subtitle="Triage, acknowledge, and resolve ML-generated equipment anomaly alerts across your organization."
        actions={
          <button
            type="button"
            onClick={fetchAlertsData}
            disabled={loading}
            className="btn-secondary"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      {/* Alert KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Alerts"
          value={counts.total}
          sublabel="All recorded incidents"
          icon={Bell}
          tone="blue"
          loading={loading}
        />
        <KpiCard
          label="Open Alerts"
          value={counts.open}
          sublabel="Immediate review needed"
          icon={ShieldAlert}
          tone={counts.open > 0 ? "red" : "emerald"}
          loading={loading}
        />
        <KpiCard
          label="Acknowledged"
          value={counts.acknowledged}
          sublabel="Under investigation"
          icon={Clock}
          tone="amber"
          loading={loading}
        />
        <KpiCard
          label="Resolved"
          value={counts.resolved}
          sublabel="Closed incidents"
          icon={CheckCircle2}
          tone="emerald"
          loading={loading}
        />
      </section>

      {/* Filter Bar */}
      <section className="industrial-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_FILTERS.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#3B82F6] text-white"
                    : "bg-[#080D18] text-slate-400 border border-slate-800 hover:text-slate-200"
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <select
            value={machineFilter}
            onChange={(e) => setMachineFilter(e.target.value)}
            className="industrial-select py-2 sm:w-48"
            aria-label="Filter by machine"
          >
            <option value="ALL">All Machines</option>
            {machines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.name}
              </option>
            ))}
          </select>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search alert message or ID..."
              className="industrial-input pl-9 py-2"
            />
          </div>
        </div>
      </section>

      {/* Alerts Table */}
      <section className="industrial-card overflow-hidden">
        <AlertsTable
          alerts={filteredAlerts}
          machineNameMap={machineNameMap}
          loading={loading}
          error={error}
          onRetry={fetchAlertsData}
          onUpdateStatus={handleStatusUpdate}
          updatingAlertId={updatingAlertId}
          emptyTitle="No matching alerts"
          emptyDescription="Adjust your status or machine filter, or check back as new telemetry arrives."
        />
      </section>
    </div>
  );
}
