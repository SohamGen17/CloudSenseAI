import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Gauge,
  RefreshCw,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAlerts, updateAlertStatus } from "../api/alertApi";
import { extractApiError } from "../api/axios";
import { getMachineAnalytics } from "../api/dashboardApi";
import {
  getMachineById,
  getMachineTypes,
  updateMachineStatus,
} from "../api/machineApi";
import { getMachinePredictions } from "../api/telemetryApi";
import AlertsTable from "../components/alerts/AlertsTable";
import KpiCard from "../components/common/KpiCard";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/common/StateFeedback";
import StatusBadge from "../components/common/StatusBadge";
import PageHeader from "../components/layout/PageHeader";
import DeleteMachineModal from "../components/machines/DeleteMachineModal";
import { downloadCsvFile } from "../utils/csvParser";
import {
  formatDateTime,
  formatParamLabel,
  formatRelativeTime,
} from "../utils/formatters";

const SCORE_WINDOWS = [
  { label: "Last 15", value: 15 },
  { label: "Last 30", value: 30 },
  { label: "All", value: 0 },
];

export default function MachineDetails() {
  const { machineId } = useParams();
  const navigate = useNavigate();
  const { refreshGlobalAlerts, refreshGlobalMachines } =
    useOutletContext() || {};

  const [machine, setMachine] = useState(null);
  const [machineType, setMachineType] = useState(null);
  const [predictions, setPredictions] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [machineStats, setMachineStats] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingAlertId, setUpdatingAlertId] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [scoreWindow, setScoreWindow] = useState(30);

  const fetchMachineDetail = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [machineRes, typesRes, predictionsRes, alertsRes, analyticsRes] =
        await Promise.all([
          getMachineById(machineId),
          getMachineTypes(),
          getMachinePredictions(machineId),
          getAlerts(),
          getMachineAnalytics(),
        ]);

      setMachine(machineRes);

      const matchedType = (Array.isArray(typesRes) ? typesRes : []).find(
        (type) => type.id === machineRes.machine_type_id
      );
      setMachineType(matchedType || null);

      setPredictions(predictionsRes?.predictions || []);

      const machineAlerts = (alertsRes?.alerts || []).filter(
        (alert) => String(alert.machine_id) === String(machineId)
      );
      setAlerts(machineAlerts);

      const stats = (analyticsRes?.machines || []).find(
        (item) => String(item.machine_id) === String(machineId)
      );
      setMachineStats(stats || null);
    } catch (err) {
      setError(extractApiError(err, "Failed to load machine diagnostics."));
    } finally {
      setLoading(false);
    }
  }, [machineId]);

  useEffect(() => {
    fetchMachineDetail();
  }, [fetchMachineDetail]);

  async function handleMachineStatusChange(nextStatus) {
    if (!machine || nextStatus === machine.status) return;
    setUpdatingStatus(true);
    try {
      await updateMachineStatus(machine.id, nextStatus);
      toast.success(`${machine.name} status updated to ${nextStatus}`);
      await Promise.all([
        fetchMachineDetail(),
        typeof refreshGlobalMachines === "function"
          ? refreshGlobalMachines()
          : Promise.resolve(),
      ]);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to update machine status"));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleAlertStatusUpdate(alertId, status) {
    setUpdatingAlertId(alertId);
    try {
      await updateAlertStatus(alertId, status);
      toast.success(`Alert marked as ${status.toLowerCase()}`);
      await Promise.all([
        fetchMachineDetail(),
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

  const latestPrediction = predictions[0] || null;
  const anomalyCount = useMemo(
    () => predictions.filter((p) => p.prediction === "ANOMALY").length,
    [predictions]
  );
  const normalCount = useMemo(
    () => predictions.filter((p) => p.prediction === "NORMAL").length,
    [predictions]
  );

  const scoreTrendData = useMemo(() => {
    const sliced =
      scoreWindow > 0 ? predictions.slice(0, scoreWindow) : predictions;
    return [...sliced]
      .reverse()
      .map((p) => ({
        id: `#${p.prediction_id}`,
        score: p.anomaly_score,
        prediction: p.prediction,
        time: formatDateTime(p.predicted_at),
      }));
  }, [predictions, scoreWindow]);

  function handleExportPredictionsCsv() {
    if (!machine || predictions.length === 0) return;
    const sensorKeys = Object.keys(machine.parameters || {});
    const headers = [
      "prediction_id",
      "prediction",
      "anomaly_score",
      ...sensorKeys,
      "predicted_at",
    ];
    const rows = predictions.map((item) => [
      item.prediction_id,
      item.prediction,
      item.anomaly_score,
      ...sensorKeys.map((key) => item.sensor_values?.[key] ?? ""),
      item.predicted_at,
    ]);
    const safeName = machine.name.toLowerCase().replace(/\s+/g, "_");
    downloadCsvFile(`${safeName}_predictions.csv`, headers, rows);
    toast.success(`Exported ${predictions.length} predictions to CSV`);
  }

  const paramDescriptionMap = useMemo(() => {
    const map = {};
    for (const param of machineType?.supported_parameters || []) {
      map[param.name] = param.description;
    }
    return map;
  }, [machineType]);

  if (loading) {
    return <LoadingState label="Loading machine telemetry & model history..." />;
  }

  if (error || !machine) {
    return (
      <div className="space-y-4">
        <Link
          to="/machines"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Machines
        </Link>
        <ErrorState
          title="Unable to load machine details"
          message={error || "Machine record could not be located."}
          onRetry={fetchMachineDetail}
        />
      </div>
    );
  }

  const parameterEntries = Object.entries(machine.parameters || {});
  const openAlertsCount = alerts.filter((a) => a.status === "OPEN").length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/machines"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 mb-3"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Machine Fleet
        </Link>

        <PageHeader
          eyebrow={`Asset ID #${machine.id} • ${machineType?.name || `Type #${machine.machine_type_id}`}`}
          title={
            <span className="inline-flex items-center gap-3 flex-wrap">
              <span>{machine.name}</span>
              <StatusBadge value={machine.status} />
            </span>
          }
          subtitle={
            machineType?.description ||
            "Configured sensor schema, latest telemetry readings, and Isolation Forest anomaly history."
          }
          actions={
            <>
              <button
                type="button"
                onClick={fetchMachineDetail}
                className="btn-secondary"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
              <Link
                to={`/data-management?machineId=${machine.id}`}
                className="btn-secondary"
              >
                <Database className="h-4 w-4" />
                Upload CSV &amp; Train
              </Link>
              <Link
                to={`/predictions?machineId=${machine.id}`}
                className="btn-primary"
              >
                <Activity className="h-4 w-4" />
                Live Telemetry
              </Link>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/20 transition-all"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            </>
          }
        />
      </div>

      {/* Machine Anomaly Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Readings"
          value={machineStats?.total_readings ?? 0}
          sublabel="Historical + live ingested"
          icon={Database}
          tone="blue"
        />
        <KpiCard
          label="Normal Predictions"
          value={normalCount}
          sublabel={`${predictions.length} total scored`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <KpiCard
          label="Anomaly Detections"
          value={anomalyCount}
          sublabel={
            predictions.length > 0
              ? `${((anomalyCount / predictions.length) * 100).toFixed(1)}% anomaly rate`
              : "No predictions yet"
          }
          icon={AlertTriangle}
          tone={anomalyCount > 0 ? "red" : "cyan"}
        />
        <KpiCard
          label="Open Alerts"
          value={openAlertsCount}
          sublabel={`${alerts.length} total machine alerts`}
          icon={Bell}
          tone={openAlertsCount > 0 ? "amber" : "emerald"}
        />
      </section>

      {/* Configured Sensors & Latest Readings */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="industrial-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Machine Specifications
            </h2>
            <Cpu className="h-4 w-4 text-[#06B6D4]" />
          </div>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-800/70">
              <dt className="text-slate-400">Machine ID</dt>
              <dd className="font-mono text-slate-200">#{machine.id}</dd>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-800/70">
              <dt className="text-slate-400">Operational Status</dt>
              <dd>
                <select
                  value={machine.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleMachineStatusChange(e.target.value)}
                  aria-label="Update machine status"
                  className="rounded-md bg-[#080D18] border border-slate-700/70 px-2.5 py-1 text-xs text-slate-200 focus:outline-none focus:border-[#3B82F6] disabled:opacity-50"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800/70">
              <dt className="text-slate-400">Category</dt>
              <dd className="text-slate-200">
                {machineType?.name || `Type #${machine.machine_type_id}`}
              </dd>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-800/70">
              <dt className="text-slate-400">Registered</dt>
              <dd className="font-mono text-slate-300">
                {formatDateTime(machine.created_at)}
              </dd>
            </div>
            <div className="flex justify-between py-1.5">
              <dt className="text-slate-400">Configured Sensors</dt>
              <dd className="font-mono text-slate-200">
                {parameterEntries.length}
              </dd>
            </div>
          </dl>

          <div className="pt-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Configured Channels
            </p>
            <div className="space-y-2">
              {parameterEntries.map(([paramKey, unit]) => (
                <div
                  key={paramKey}
                  className="flex items-center justify-between rounded-lg bg-[#080D18] border border-slate-800 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-200">
                      {formatParamLabel(paramKey)}
                    </p>
                    {paramDescriptionMap[paramKey] && (
                      <p className="text-[11px] text-slate-500">
                        {paramDescriptionMap[paramKey]}
                      </p>
                    )}
                  </div>
                  <span className="rounded bg-[#3B82F6]/12 border border-[#3B82F6]/30 px-2 py-0.5 font-mono text-[11px] text-[#38BDF8]">
                    {unit}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Latest Readings + Anomaly Score Trend */}
        <div className="lg:col-span-2 space-y-5">
          <div className="industrial-card p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Latest Telemetry Snapshot
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  {latestPrediction
                    ? `Recorded ${formatRelativeTime(latestPrediction.predicted_at)} (${formatDateTime(latestPrediction.predicted_at)})`
                    : "No live telemetry predictions recorded for this asset yet"}
                </p>
              </div>
              {latestPrediction && (
                <div className="flex items-center gap-2">
                  <StatusBadge value={latestPrediction.prediction} />
                  <span className="rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1 font-mono text-xs text-slate-200">
                    Score: {latestPrediction.anomaly_score}
                  </span>
                </div>
              )}
            </div>

            {!latestPrediction ? (
              <EmptyState
                icon={Gauge}
                title="No latest reading available"
                description="Send live telemetry from the Live Telemetry Monitoring view to evaluate sensor readings."
                action={
                  <Link
                    to={`/predictions?machineId=${machine.id}`}
                    className="btn-primary"
                  >
                    Open Live Telemetry
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {parameterEntries.map(([paramKey, unit]) => {
                  const val = latestPrediction.sensor_values?.[paramKey];
                  return (
                    <div
                      key={paramKey}
                      className="rounded-lg bg-[#080D18] border border-slate-800 p-3.5"
                    >
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        {formatParamLabel(paramKey)}
                      </p>
                      <div className="mt-1.5 flex items-baseline gap-1.5">
                        <span className="font-mono text-xl font-semibold text-[#F8FAFC] tabular-nums">
                          {val !== undefined ? val : "—"}
                        </span>
                        <span className="font-mono text-xs text-[#38BDF8]">
                          {unit}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="industrial-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Anomaly Score Trajectory
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Isolation Forest decision function (negative values indicate
                  anomalous behavior)
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-[#080D18] border border-slate-800 p-0.5">
                {SCORE_WINDOWS.map((win) => (
                  <button
                    key={win.label}
                    type="button"
                    onClick={() => setScoreWindow(win.value)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      scoreWindow === win.value
                        ? "bg-[#162338] text-[#38BDF8]"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {win.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-56 w-full">
              {scoreTrendData.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="No score history"
                  description="Score trajectory appears after telemetry predictions are logged."
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={scoreTrendData}
                    margin={{ top: 8, right: 12, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke="rgba(148, 163, 184, 0.1)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="id"
                      stroke="#64748B"
                      tick={{ fill: "#94A3B8", fontSize: 11 }}
                      tickLine={false}
                    />
                    <YAxis
                      stroke="#64748B"
                      tick={{ fill: "#94A3B8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ReferenceLine
                      y={0}
                      stroke="#EF4444"
                      strokeDasharray="4 4"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0D1422",
                        borderColor: "rgba(148, 163, 184, 0.25)",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#F8FAFC",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Anomaly Score"
                      stroke="#06B6D4"
                      strokeWidth={2}
                      dot={{ r: 3, fill: "#06B6D4" }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Prediction History Table */}
      <section className="industrial-card overflow-hidden">
        <div className="border-b border-slate-800/80 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Prediction History
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Chronological record of scored telemetry vectors for {machine.name}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-slate-400">
              {predictions.length} records
            </span>
            {predictions.length > 0 && (
              <button
                type="button"
                onClick={handleExportPredictionsCsv}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <Download className="h-3.5 w-3.5 text-[#38BDF8]" />
                Export CSV
              </button>
            )}
          </div>
        </div>

        {predictions.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No predictions yet"
            description="Train an Isolation Forest model and submit telemetry to populate prediction history."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Prediction ID</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Anomaly Score</th>
                  <th className="py-3 px-4">Sensor Values</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {predictions.slice(0, 25).map((item) => (
                  <tr
                    key={item.prediction_id}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-slate-300 whitespace-nowrap">
                      PRD-{String(item.prediction_id).padStart(4, "0")}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge value={item.prediction} />
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {item.anomaly_score}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(item.sensor_values || {}).map(
                          ([key, val]) => (
                            <span
                              key={key}
                              className="rounded bg-[#080D18] border border-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                            >
                              {key}: <strong className="text-white">{val}</strong>
                              {machine.parameters?.[key]
                                ? ` ${machine.parameters[key]}`
                                : ""}
                            </span>
                          )
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.predicted_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Associated Alerts */}
      <section className="industrial-card overflow-hidden">
        <div className="border-b border-slate-800/80 px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Associated Alerts
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Alerts triggered by anomalous readings on {machine.name}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400">
            {alerts.length} total
          </span>
        </div>

        <AlertsTable
          alerts={alerts}
          machineNameMap={{ [machine.id]: machine.name }}
          onUpdateStatus={handleAlertStatusUpdate}
          updatingAlertId={updatingAlertId}
          emptyTitle="No alerts for this machine"
          emptyDescription="No anomaly alerts have been generated for this unit."
        />
      </section>

      <DeleteMachineModal
        machine={deleteModalOpen ? machine : null}
        onClose={() => setDeleteModalOpen(false)}
        onDeleted={async () => {
          await Promise.all([
            typeof refreshGlobalAlerts === "function"
              ? refreshGlobalAlerts()
              : Promise.resolve(),
            typeof refreshGlobalMachines === "function"
              ? refreshGlobalMachines()
              : Promise.resolve(),
          ]);
          navigate("/machines", { replace: true });
        }}
      />
    </div>
  );
}
