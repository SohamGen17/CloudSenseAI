import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  Cpu,
  Database,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { extractApiError } from "../api/axios";
import { getMachineAnalytics } from "../api/dashboardApi";
import { getMachines, getMachineTypes } from "../api/machineApi";
import StatusBadge from "../components/common/StatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/StateFeedback";
import PageHeader from "../components/layout/PageHeader";
import DeleteMachineModal from "../components/machines/DeleteMachineModal";
import RegisterMachineModal from "../components/machines/RegisterMachineModal";
import { formatNumber, formatParamLabel } from "../utils/formatters";

export default function Machines() {
  const { refreshGlobalAlerts } = useOutletContext() || {};

  const [machines, setMachines] = useState([]);
  const [machineTypes, setMachineTypes] = useState([]);
  const [analyticsMap, setAnalyticsMap] = useState({});
  const [searchTerm, setSearchTerm] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [machineToDelete, setMachineToDelete] = useState(null);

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

  const filteredMachines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return machines;
    return machines.filter((machine) => {
      const typeName = (typeNameMap[machine.machine_type_id] || "").toLowerCase();
      return (
        machine.name.toLowerCase().includes(q) ||
        typeName.includes(q) ||
        String(machine.id).includes(q)
      );
    });
  }, [machines, searchTerm, typeNameMap]);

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
              onClick={() => setModalOpen(true)}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" />
              Register Machine
            </button>
          </>
        }
      />

      {/* Search & Summary bar */}
      <div className="industrial-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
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
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>
            Total Assets:{" "}
            <strong className="font-mono text-slate-200">
              {machines.length}
            </strong>
          </span>
          <span>
            Categories:{" "}
            <strong className="font-mono text-slate-200">
              {machineTypes.length}
            </strong>
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="industrial-card overflow-hidden">
        {loading ? (
          <LoadingState label="Loading machine fleet..." />
        ) : error ? (
          <div className="p-6">
            <ErrorState
              title="Unable to load machines"
              message={error}
              onRetry={fetchMachinesData}
            />
          </div>
        ) : filteredMachines.length === 0 ? (
          <EmptyState
            icon={Cpu}
            title={
              machines.length === 0
                ? "No machines registered yet"
                : "No machines match your search"
            }
            description={
              machines.length === 0
                ? "Register your first industrial asset and configure its sensor parameters to begin predictive monitoring."
                : "Try adjusting your search query."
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
        ) : (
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
                        <StatusBadge value={machine.status} />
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
        )}
      </div>

      <RegisterMachineModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => fetchMachinesData()}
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
          ]);
        }}
      />
    </div>
  );
}
