import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Cpu,
  Database,
  Eye,
  Layers,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useOutletContext } from "react-router-dom";
import { extractApiError } from "../api/axios";
import { getMachineAnalytics } from "../api/dashboardApi";
import {
  getMachines,
  getMachineTypes,
  updateMachineStatus,
} from "../api/machineApi";
import StatusBadge from "../components/common/StatusBadge";
import {
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "../components/common/StateFeedback";
import PageHeader from "../components/layout/PageHeader";
import CreateMachineTypeModal from "../components/machines/CreateMachineTypeModal";
import DeleteMachineModal from "../components/machines/DeleteMachineModal";
import RegisterMachineModal from "../components/machines/RegisterMachineModal";
import { formatNumber, formatParamLabel } from "../utils/formatters";

const STATUS_FILTERS = ["ALL", "active", "inactive", "maintenance"];

export default function Machines() {
  const { refreshGlobalAlerts, refreshGlobalMachines } =
    useOutletContext() || {};

  const [machines, setMachines] = useState([]);
  const [machineTypes, setMachineTypes] = useState([]);
  const [analyticsMap, setAnalyticsMap] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState("table");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [preferredTypeId, setPreferredTypeId] = useState(null);
  const [typesRefreshKey, setTypesRefreshKey] = useState(0);
  const [machineToDelete, setMachineToDelete] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const fetchMachinesData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [machinesRes, typesRes, analyticsRes] = await Promise.all([
        getMachines(),
        getMachineTypes(),
        getMachineAnalytics(),
      ]);

      setMachines(Array.isArray(machinesRes) ? machinesRes : []);
      setMachineTypes(Array.isArray(typesRes) ? typesRes : []);

      const map = {};
      for (const entry of analyticsRes?.machines || []) {
        map[entry.machine_id] = entry;
      }
      setAnalyticsMap(map);
    } catch (err) {
      setError(extractApiError(err, "Failed to fetch registered machines."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMachinesData();
  }, [fetchMachinesData]);

  const typeNameMap = useMemo(() => {
    const map = {};
    for (const type of machineTypes) {
      map[type.id] = type.name;
    }
    return map;
  }, [machineTypes]);

  async function handleStatusChange(machine, nextStatus) {
    if (!nextStatus || nextStatus === machine.status) return;
    setUpdatingStatusId(machine.id);
    try {
      await updateMachineStatus(machine.id, nextStatus);
      toast.success(`${machine.name} status set to ${nextStatus}`);
      await Promise.all([
        fetchMachinesData(),
        typeof refreshGlobalMachines === "function"
          ? refreshGlobalMachines()
          : Promise.resolve(),
      ]);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update machine status"));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  const filteredMachines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return machines.filter((machine) => {
      if (
        statusFilter !== "ALL" &&
        String(machine.status).toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const typeName = (typeNameMap[machine.machine_type_id] || "").toLowerCase();
      return (
        machine.name.toLowerCase().includes(q) ||
        typeName.includes(q) ||
        String(machine.id).includes(q)
      );
    });
  }, [machines, searchTerm, statusFilter, typeNameMap]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Asset Registry"
        title="Industrial Machines"
        subtitle="Manage registered equipment, sensor schemas, historical data readiness, and anomaly telemetry."
        actions={
          <>
            <button
              type="button"
              onClick={fetchMachinesData}
              disabled={loading}
              className="btn-secondary"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setCategoryModalOpen(true)}
              className="btn-secondary"
            >
              <Layers className="h-4 w-4 text-[#38BDF8]" />
              New Category
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Register Machine
            </button>
          </>
        }
      />

      {/* Search, Status Filter & View Toggle */}
      <div className="industrial-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by name, type, or ID..."
              className="industrial-input pl-9 py-2"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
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
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              Assets:{" "}
              <strong className="font-mono text-slate-200">
                {filteredMachines.length}/{machines.length}
              </strong>
            </span>
            <span>
              Categories:{" "}
              <strong className="font-mono text-slate-200">
                {machineTypes.length}
              </strong>
            </span>
          </div>

          <div className="inline-flex rounded-lg bg-[#080D18] border border-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === "table"
                  ? "bg-[#162338] text-[#38BDF8]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              aria-label="Table view"
              title="Table view"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`rounded-md p-1.5 transition-colors ${
                viewMode === "grid"
                  ? "bg-[#162338] text-[#38BDF8]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
              aria-label="Grid card view"
              title="Grid card view"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Machine Fleet Content */}
      {loading ? (
        viewMode === "grid" ? (
          <CardGridSkeleton count={6} />
        ) : (
          <div className="industrial-card overflow-hidden">
            <TableSkeleton rows={5} columns={7} />
          </div>
        )
      ) : error ? (
        <div className="industrial-card p-6">
          <ErrorState
            title="Unable to load machines"
            message={error}
            onRetry={fetchMachinesData}
          />
        </div>
      ) : filteredMachines.length === 0 ? (
        <div className="industrial-card overflow-hidden">
          <EmptyState
            icon={Cpu}
            title={
              machines.length === 0
                ? "No machines registered yet"
                : "No machines match your filter"
            }
            description={
              machines.length === 0
                ? "Register your first industrial asset and configure its sensor parameters to begin predictive monitoring."
                : "Try adjusting your search query or status filter."
            }
            action={
              machines.length === 0 && (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Register Machine
                </button>
              )
            }
          />
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredMachines.map((machine) => {
            const stats = analyticsMap[machine.id] || {};
            const paramEntries = Object.entries(machine.parameters || {});
            const typeName =
              typeNameMap[machine.machine_type_id] ||
              `Type #${machine.machine_type_id}`;

            const totalPreds = stats.total_predictions ?? 0;
            const normalPreds = stats.normal_predictions ?? 0;
            const anomalyPreds = stats.anomaly_predictions ?? 0;
            const normalPct =
              totalPreds > 0 ? Math.round((normalPreds / totalPreds) * 100) : 100;

            return (
              <div
                key={machine.id}
                className="industrial-card-hover p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        to={`/machines/${machine.id}`}
                        className="text-base font-semibold text-[#F8FAFC] hover:text-[#38BDF8] transition-colors truncate block"
                      >
                        {machine.name}
                      </Link>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {typeName} •{" "}
                        <span className="font-mono text-slate-500">
                          ID #{machine.id}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge value={machine.status} />
                      <select
                        value={machine.status}
                        disabled={updatingStatusId === machine.id}
                        onChange={(e) =>
                          handleStatusChange(machine, e.target.value)
                        }
                        aria-label={`Change status for ${machine.name}`}
                        className="rounded-md bg-[#080D18] border border-slate-700/70 px-1.5 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-[#3B82F6] disabled:opacity-50"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                        <option value="maintenance">Maintenance</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {paramEntries.map(([key, unit]) => (
                      <span
                        key={key}
                        className="inline-flex items-center gap-1 rounded bg-[#080D18] border border-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                      >
                        <span>{formatParamLabel(key)}</span>
                        <span className="font-mono text-[#38BDF8]">({unit})</span>
                      </span>
                    ))}
                  </div>

                  <div className="rounded-lg bg-[#080D18] border border-slate-800/90 p-3 space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-500">
                          Readings
                        </p>
                        <p className="font-mono font-semibold text-slate-200 tabular-nums">
                          {formatNumber(stats.total_readings ?? 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-500">
                          Predictions
                        </p>
                        <p className="font-mono font-semibold text-slate-200 tabular-nums">
                          {formatNumber(totalPreds)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-slate-500">
                          Open Alerts
                        </p>
                        <p
                          className={`font-mono font-semibold tabular-nums ${
                            (stats.open_alerts ?? 0) > 0
                              ? "text-red-400"
                              : "text-emerald-400"
                          }`}
                        >
                          {formatNumber(stats.open_alerts ?? 0)}
                        </p>
                      </div>
                    </div>

                    {totalPreds > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>Normal {normalPct}%</span>
                          <span className="text-red-400">
                            {anomalyPreds} anomalies
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-red-500/40">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${normalPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800/80">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/machines/${machine.id}`}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
                      Details
                    </Link>
                    <Link
                      to={`/data-management?machineId=${machine.id}`}
                      className="inline-flex items-center gap-1 rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
                    >
                      <Database className="h-3.5 w-3.5 text-slate-400" />
                      Data
                    </Link>
                    <Link
                      to={`/predictions?machineId=${machine.id}`}
                      className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6]/15 border border-[#3B82F6]/30 px-2.5 py-1.5 text-[11px] font-medium text-[#60A5FA] hover:bg-[#3B82F6]/25 transition-colors"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      Monitor
                    </Link>
                  </div>

                  <button
                    type="button"
                    onClick={() => setMachineToDelete(machine)}
                    className="inline-flex items-center gap-1 rounded-md bg-red-500/10 border border-red-500/30 px-2.5 py-1.5 text-[11px] font-medium text-red-400 hover:bg-red-500/20 transition-colors"
                    aria-label={`Delete ${machine.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="industrial-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-4">Machine</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Configured Sensors</th>
                  <th className="py-3.5 px-4 text-right">Readings</th>
                  <th className="py-3.5 px-4 text-right">Predictions</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredMachines.map((machine) => {
                  const stats = analyticsMap[machine.id] || {};
                  const paramEntries = Object.entries(machine.parameters || {});
                  const typeName =
                    typeNameMap[machine.machine_type_id] ||
                    `Type #${machine.machine_type_id}`;

                  return (
                    <tr
                      key={machine.id}
                      className="hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-4 px-4 whitespace-nowrap">
                        <Link
                          to={`/machines/${machine.id}`}
                          className="font-semibold text-[#F8FAFC] hover:text-[#38BDF8] transition-colors"
                        >
                          {machine.name}
                        </Link>
                        <p className="font-mono text-[11px] text-slate-500">
                          ID #{machine.id}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-slate-300 whitespace-nowrap">
                        {typeName}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <StatusBadge value={machine.status} />
                          <select
                            value={machine.status}
                            disabled={updatingStatusId === machine.id}
                            onChange={(e) =>
                              handleStatusChange(machine, e.target.value)
                            }
                            aria-label={`Change status for ${machine.name}`}
                            className="rounded-md bg-[#080D18] border border-slate-700/70 px-2 py-1 text-[11px] text-slate-300 focus:outline-none focus:border-[#3B82F6] disabled:opacity-50"
                          >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="maintenance">Maintenance</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-md">
                          {paramEntries.map(([key, unit]) => (
                            <span
                              key={key}
                              className="inline-flex items-center gap-1 rounded bg-[#080D18] border border-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                            >
                              <span>{formatParamLabel(key)}</span>
                              <span className="font-mono text-[#38BDF8]">
                                ({unit})
                              </span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatNumber(stats.total_readings ?? 0)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono text-slate-200 tabular-nums whitespace-nowrap">
                        {formatNumber(stats.total_predictions ?? 0)}
                      </td>
                      <td className="py-4 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/machines/${machine.id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 border border-slate-700/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-slate-700/70 transition-colors"
                          >
                            <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
                            Details
                          </Link>
                          <Link
                            to={`/data-management?machineId=${machine.id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
                            title="Upload CSV & Train ML Model"
                          >
                            <Database className="h-3.5 w-3.5 text-slate-400" />
                            Data
                          </Link>
                          <Link
                            to={`/predictions?machineId=${machine.id}`}
                            className="inline-flex items-center gap-1 rounded-md bg-[#3B82F6]/15 border border-[#3B82F6]/30 px-2.5 py-1.5 text-[11px] font-medium text-[#60A5FA] hover:bg-[#3B82F6]/25 transition-colors"
                            title="Live Telemetry"
                          >
                            <Activity className="h-3.5 w-3.5" />
                            Monitor
                          </Link>
                          <button
                            type="button"
                            onClick={() => setMachineToDelete(machine)}
                            className="inline-flex items-center gap-1 rounded-md bg-red-500/10 border border-red-500/30 px-2.5 py-1.5 text-[11px] font-medium text-red-400 hover:bg-red-500/20 transition-colors"
                            title={`Delete ${machine.name}`}
                            aria-label={`Delete ${machine.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <RegisterMachineModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        preferredTypeId={preferredTypeId}
        typesRefreshKey={typesRefreshKey}
        suspendEscape={categoryModalOpen}
        onOpenCreateCategory={() => setCategoryModalOpen(true)}
        onCreated={async () => {
          await Promise.all([
            fetchMachinesData(),
            typeof refreshGlobalMachines === "function"
              ? refreshGlobalMachines()
              : Promise.resolve(),
          ]);
        }}
      />

      <CreateMachineTypeModal
        isOpen={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        onCreated={async (createdType) => {
          if (createdType?.id) {
            setPreferredTypeId(createdType.id);
          }
          setTypesRefreshKey((k) => k + 1);
          await fetchMachinesData();
        }}
      />

      <DeleteMachineModal
        machine={machineToDelete}
        onClose={() => setMachineToDelete(null)}
        onDeleted={async () => {
          await Promise.all([
            fetchMachinesData(),
            typeof refreshGlobalAlerts === "function"
              ? refreshGlobalAlerts()
              : Promise.resolve(),
            typeof refreshGlobalMachines === "function"
              ? refreshGlobalMachines()
              : Promise.resolve(),
          ]);
        }}
      />
    </div>
  );
}
