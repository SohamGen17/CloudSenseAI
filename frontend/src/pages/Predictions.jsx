import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Copy,
  Cpu,
  Gauge,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Thermometer,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAlerts } from "../api/alertApi";
import { extractApiError } from "../api/axios";
import { getMachines } from "../api/machineApi";
import { getMachinePredictions, sendTelemetry } from "../api/telemetryApi";
import {
  ChartSkeleton,
  EmptyState,
  ErrorState,
  LoadingState,
  TableSkeleton,
} from "../components/common/StateFeedback";
import StatusBadge from "../components/common/StatusBadge";
import PageHeader from "../components/layout/PageHeader";
import {
  formatDateTime,
  formatParamLabel,
  formatRelativeTime,
} from "../utils/formatters";

const SENSOR_ICONS = {
  temperature: Thermometer,
  current: Zap,
  voltage: Gauge,
  vibration: Activity,
  rpm: Radio,
};

const TRACE_COLORS = ["#3B82F6", "#06B6D4", "#22C55E", "#F59E0B", "#A855F7"];

export default function Predictions() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { refreshGlobalAlerts } = useOutletContext() || {};

  const [machines, setMachines] = useState([]);
  const [selectedMachineId, setSelectedMachineId] = useState(
    searchParams.get("machineId") || ""
  );

  const [predictions, setPredictions] = useState([]);
  const [machineAlerts, setMachineAlerts] = useState([]);
  const [sensorInputs, setSensorInputs] = useState({});
  const [latestSubmission, setLatestSubmission] = useState(null);
  const [hiddenTraces, setHiddenTraces] = useState({});

  const [loadingMachines, setLoadingMachines] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [autoPoll, setAutoPoll] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [, setClockTick] = useState(0);

  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");

  const fetchMachines = useCallback(async () => {
    setLoadingMachines(true);
    setError("");

    try {
      const list = await getMachines();
      const normalized = Array.isArray(list) ? list : [];
      setMachines(normalized);

      setSelectedMachineId((prev) => {
        if (prev && normalized.some((m) => String(m.id) === String(prev))) {
          return prev;
        }
        return normalized.length > 0 ? String(normalized[0].id) : "";
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to fetch registered machines."));
    } finally {
      setLoadingMachines(false);
    }
  }, []);

  useEffect(() => {
    fetchMachines();
  }, [fetchMachines]);

  const selectedMachine = useMemo(
    () => machines.find((m) => String(m.id) === String(selectedMachineId)) || null,
    [machines, selectedMachineId]
  );

  // Reset dynamic sensor form inputs when machine changes
  useEffect(() => {
    if (!selectedMachine) {
      setSensorInputs({});
      return;
    }
    const nextInputs = {};
    for (const paramKey of Object.keys(selectedMachine.parameters || {})) {
      nextInputs[paramKey] = "";
    }
    setSensorInputs(nextInputs);
    setHiddenTraces({});
    setLatestSubmission(null);
    setSubmitError("");
  }, [selectedMachine]);

  const fetchMachineTelemetryData = useCallback(
    async (silent = false) => {
      if (!selectedMachineId) return;
      if (!silent) setLoadingHistory(true);

      try {
        const [predRes, alertsRes] = await Promise.all([
          getMachinePredictions(selectedMachineId),
          getAlerts(),
        ]);

        setPredictions(predRes?.predictions || []);
        const filteredAlerts = (alertsRes?.alerts || []).filter(
          (a) => String(a.machine_id) === String(selectedMachineId)
        );
        setMachineAlerts(filteredAlerts);
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (!silent) {
          toast.error(
            extractApiError(err, "Failed to load machine prediction history.")
          );
        }
      } finally {
        if (!silent) setLoadingHistory(false);
      }
    },
    [selectedMachineId]
  );

  useEffect(() => {
    if (selectedMachineId) {
      fetchMachineTelemetryData(false);
    }
  }, [selectedMachineId, fetchMachineTelemetryData]);

  // Visibility-aware 5s polling (fetches real API records only, never fabricates data)
  useEffect(() => {
    if (!autoPoll || !selectedMachineId) return;

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchMachineTelemetryData(true);
        refreshGlobalAlerts?.();
      }
    }, 5000);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        fetchMachineTelemetryData(true);
        refreshGlobalAlerts?.();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [autoPoll, selectedMachineId, fetchMachineTelemetryData, refreshGlobalAlerts]);

  // Refresh "Last synced Xs ago" display smoothly
  useEffect(() => {
    if (!lastSyncedAt) return;
    const timer = setInterval(() => setClockTick((t) => t + 1), 5000);
    return () => clearInterval(timer);
  }, [lastSyncedAt]);

  function handleMachineChange(nextId) {
    setSelectedMachineId(nextId);
    setSearchParams(nextId ? { machineId: nextId } : {});
  }

  function handleSensorInputChange(paramKey, value) {
    setSensorInputs((prev) => ({
      ...prev,
      [paramKey]: value,
    }));
  }

  const latestPrediction = predictions[0] || null;
  const latestAlert = machineAlerts[0] || null;
  const parameterEntries = useMemo(
    () => Object.entries(selectedMachine?.parameters || {}),
    [selectedMachine]
  );

  function handlePopulateFromLatest() {
    if (!latestPrediction?.sensor_values || !selectedMachine) return;
    const filled = {};
    for (const [paramKey] of parameterEntries) {
      const val = latestPrediction.sensor_values[paramKey];
      filled[paramKey] = val !== undefined && val !== null ? String(val) : "";
    }
    setSensorInputs(filled);
    setSubmitError("");
    toast.success("Populated inputs from latest recorded reading");
  }

  function handleClearInputs() {
    const cleared = {};
    for (const [paramKey] of parameterEntries) {
      cleared[paramKey] = "";
    }
    setSensorInputs(cleared);
    setSubmitError("");
  }

  function toggleTrace(paramKey) {
    setHiddenTraces((prev) => ({
      ...prev,
      [paramKey]: !prev[paramKey],
    }));
  }

  async function handleSendTelemetry(event) {
    event.preventDefault();
    if (!selectedMachine) return;
    setSubmitError("");

    const paramKeys = Object.keys(selectedMachine.parameters || {});
    const numericPayload = {};

    for (const key of paramKeys) {
      const raw = sensorInputs[key];
      if (raw === undefined || raw === null || String(raw).trim() === "") {
        setSubmitError(
          `Please enter a numeric value for ${formatParamLabel(key)}.`
        );
        return;
      }
      const parsed = Number(raw);
      if (!Number.isFinite(parsed)) {
        setSubmitError(
          `${formatParamLabel(key)} must be a valid finite number.`
        );
        return;
      }
      numericPayload[key] = parsed;
    }

    setSubmitting(true);
    try {
      const result = await sendTelemetry(selectedMachine.id, numericPayload);
      setLatestSubmission(result);

      if (result.prediction === "ANOMALY") {
        toast.error(
          `ANOMALY detected (score: ${result.anomaly_score})${
            result.alert_generated ? ` • Alert #${result.alert_id} generated` : ""
          }`
        );
      } else {
        toast.success(
          `Telemetry scored NORMAL (score: ${result.anomaly_score})`
        );
      }

      await Promise.all([
        fetchMachineTelemetryData(true),
        typeof refreshGlobalAlerts === "function"
          ? refreshGlobalAlerts()
          : Promise.resolve(),
      ]);
    } catch (err) {
      const msg = extractApiError(err, "Telemetry ingestion failed.");
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const telemetryChartData = useMemo(() => {
    return [...predictions]
      .slice(0, 30)
      .reverse()
      .map((item) => ({
        id: `#${item.prediction_id}`,
        score: item.anomaly_score,
        prediction: item.prediction,
        ...(item.sensor_values || {}),
      }));
  }, [predictions]);

  const displayedPrediction =
    latestSubmission?.prediction || latestPrediction?.prediction;
  const displayedScore =
    latestSubmission?.anomaly_score !== undefined
      ? latestSubmission.anomaly_score
      : latestPrediction?.anomaly_score;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Real-Time Inference"
        title="Live Telemetry Monitoring"
        subtitle="Inspect live machine sensor telemetry, plot multi-sensor streams, submit test vectors, and track Isolation Forest scores."
        actions={
          <>
            {lastSyncedAt && (
              <span className="hidden sm:inline-flex items-center rounded-lg bg-[#0D1422] border border-slate-800 px-3 py-2 font-mono text-[11px] text-slate-400">
                Synced {formatRelativeTime(lastSyncedAt)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setAutoPoll((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                autoPoll
                  ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                  : "bg-[#162338] border-slate-700/60 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoPoll ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                }`}
              />
              {autoPoll ? "Auto-Sync On (5s)" : "Auto-Sync Off"}
            </button>
            <button
              type="button"
              onClick={() => fetchMachineTelemetryData(false)}
              disabled={loadingHistory || !selectedMachineId}
              className="btn-secondary"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingHistory ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          </>
        }
      />

      {loadingMachines ? (
        <LoadingState label="Loading machine configurations..." />
      ) : error ? (
        <ErrorState
          title="Unable to load telemetry console"
          message={error}
          onRetry={fetchMachines}
        />
      ) : machines.length === 0 ? (
        <div className="industrial-card">
          <EmptyState
            icon={Cpu}
            title="No machines registered"
            description="Register a machine and train its ML model before sending live telemetry."
            action={
              <Link to="/machines" className="btn-primary">
                Register Machine
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Machine Selector & Latest Status Strip */}
          <section className="industrial-card p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-4">
              <label
                htmlFor="telemetry-machine-select"
                className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Monitored Machine
              </label>
              <select
                id="telemetry-machine-select"
                value={selectedMachineId}
                onChange={(e) => handleMachineChange(e.target.value)}
                className="industrial-select"
              >
                {machines.map((machine) => (
                  <option key={machine.id} value={machine.id}>
                    {machine.name} (ID #{machine.id})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-[#080D18] border border-slate-800 px-3.5 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Latest Prediction
                </p>
                <div className="mt-1">
                  {displayedPrediction ? (
                    <StatusBadge value={displayedPrediction} />
                  ) : (
                    <span className="text-xs text-slate-500">No data yet</span>
                  )}
                </div>
              </div>

              <div className="rounded-lg bg-[#080D18] border border-slate-800 px-3.5 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Anomaly Score
                </p>
                <p className="mt-1 font-mono text-base font-semibold text-[#F8FAFC] tabular-nums">
                  {displayedScore !== undefined ? displayedScore : "—"}
                </p>
              </div>

              <div className="rounded-lg bg-[#080D18] border border-slate-800 px-3.5 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Latest Alert Status
                </p>
                <div className="mt-1 flex items-center gap-2">
                  {latestAlert ? (
                    <>
                      <StatusBadge value={latestAlert.status} />
                      <span className="font-mono text-[11px] text-slate-400">
                        #{latestAlert.id}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">No alerts</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Dynamic Sensor Value Cards */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Configured Sensor Channels (Latest Recorded Values)
              </h2>
              {latestPrediction && (
                <span className="font-mono text-[11px] text-slate-400">
                  Last updated: {formatDateTime(latestPrediction.predicted_at)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {parameterEntries.map(([paramKey, unit]) => {
                const Icon = SENSOR_ICONS[paramKey] || Gauge;
                const val = latestPrediction?.sensor_values?.[paramKey];
                return (
                  <div
                    key={paramKey}
                    className="industrial-card-hover p-4 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        {formatParamLabel(paramKey)}
                      </p>
                      <div className="mt-1.5 flex items-baseline gap-1.5">
                        <span className="font-mono text-2xl font-semibold text-[#F8FAFC] tabular-nums">
                          {val !== undefined ? val : "—"}
                        </span>
                        <span className="font-mono text-xs text-[#38BDF8]">
                          {unit}
                        </span>
                      </div>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/12 border border-[#3B82F6]/25 text-[#60A5FA]">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Live Multi-Sensor Stream & Anomaly Score Charts */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 industrial-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    Multi-Sensor Telemetry Stream
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Recent sensor readings across configured channels (click a
                    pill to isolate traces)
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {parameterEntries.map(([paramKey], idx) => {
                    const color = TRACE_COLORS[idx % TRACE_COLORS.length];
                    const isHidden = Boolean(hiddenTraces[paramKey]);
                    return (
                      <button
                        key={paramKey}
                        type="button"
                        onClick={() => toggleTrace(paramKey)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium transition-opacity ${
                          isHidden
                            ? "border-slate-800 bg-[#080D18] text-slate-500 opacity-55"
                            : "border-slate-700 bg-[#080D18] text-slate-200"
                        }`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {formatParamLabel(paramKey)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-64 w-full">
                {loadingHistory ? (
                  <ChartSkeleton heightClass="h-64" />
                ) : telemetryChartData.length === 0 ? (
                  <EmptyState
                    icon={Activity}
                    title="No sensor stream yet"
                    description="Submit telemetry below or run your simulator to visualize live sensor curves."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetryChartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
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
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0D1422",
                          borderColor: "rgba(148, 163, 184, 0.25)",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "#F8FAFC",
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      {parameterEntries.map(([paramKey, unit], idx) =>
                        hiddenTraces[paramKey] ? null : (
                          <Line
                            key={paramKey}
                            type="monotone"
                            dataKey={paramKey}
                            name={`${formatParamLabel(paramKey)} (${unit})`}
                            stroke={TRACE_COLORS[idx % TRACE_COLORS.length]}
                            strokeWidth={2}
                            dot={{ r: 2.5 }}
                            activeDot={{ r: 4.5 }}
                          />
                        )
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="xl:col-span-5 industrial-card p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Anomaly Score Timeline
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Decision boundary at 0.0 (below 0 triggers ANOMALY alerts)
                </p>
              </div>

              <div className="h-64 w-full">
                {loadingHistory ? (
                  <ChartSkeleton heightClass="h-64" />
                ) : telemetryChartData.length === 0 ? (
                  <EmptyState
                    icon={Gauge}
                    title="No score timeline"
                    description="Isolation Forest scores will chart automatically as readings arrive."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={telemetryChartData}
                      margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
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
          </section>

          {/* Manual Test-Reading Form & Latest Telemetry Result */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 industrial-card p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    Manual Telemetry Ingestion
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Constructs{" "}
                    <code className="font-mono text-slate-300">
                      sensor_values
                    </code>{" "}
                    dynamically for {selectedMachine?.name} and posts to{" "}
                    <code className="font-mono text-slate-300">
                      /machines/{selectedMachine?.id}/telemetry
                    </code>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {latestPrediction?.sensor_values && (
                    <button
                      type="button"
                      onClick={handlePopulateFromLatest}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#080D18] border border-slate-700/70 px-2.5 py-1.5 text-[11px] font-medium text-[#38BDF8] hover:border-slate-600 transition-colors"
                    >
                      <Copy className="h-3 w-3" />
                      Fill from Latest
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearInputs}
                    className="inline-flex items-center gap-1 rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear
                  </button>
                </div>
              </div>

              {submitError && (
                <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSendTelemetry} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {parameterEntries.map(([paramKey, unit]) => (
                    <div key={paramKey}>
                      <label
                        htmlFor={`sensor-input-${paramKey}`}
                        className="flex items-center justify-between text-xs font-medium text-slate-300 mb-1.5"
                      >
                        <span>{formatParamLabel(paramKey)}</span>
                        <span className="font-mono text-[11px] text-[#38BDF8]">
                          {unit}
                        </span>
                      </label>
                      <input
                        id={`sensor-input-${paramKey}`}
                        type="number"
                        step="any"
                        value={sensorInputs[paramKey] ?? ""}
                        onChange={(e) =>
                          handleSensorInputChange(paramKey, e.target.value)
                        }
                        placeholder={`Enter ${paramKey} (${unit})`}
                        className="industrial-input font-mono"
                        disabled={submitting}
                        required
                      />
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <p className="text-[11px] text-slate-400">
                    Requires a trained model.{" "}
                    <Link
                      to={`/data-management?machineId=${selectedMachine?.id}`}
                      className="text-[#38BDF8] hover:underline"
                    >
                      Train model in Data Management
                    </Link>
                  </p>
                  <button
                    type="submit"
                    disabled={submitting || parameterEntries.length === 0}
                    className="btn-primary"
                  >
                    <Send className="h-4 w-4" />
                    {submitting ? "Evaluating Telemetry..." : "Send Telemetry"}
                  </button>
                </div>
              </form>
            </div>

            {/* Latest Telemetry Result Card */}
            <div className="lg:col-span-5 industrial-card p-6 flex flex-col justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Latest Telemetry Result
                </h2>
                <p className="text-xs text-[#94A3B8] mb-4">
                  Immediate inference outcome and automated alert trigger status
                </p>

                {!latestSubmission ? (
                  <div className="rounded-xl bg-[#080D18] border border-slate-800 p-6 text-center">
                    <Activity className="mx-auto h-7 w-7 text-slate-500 mb-2" />
                    <p className="text-xs font-medium text-slate-300">
                      Awaiting telemetry submission
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Submit a sensor reading vector on the left to view live ML
                      scoring and alert generation output.
                    </p>
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-4 space-y-3 ${
                      latestSubmission.prediction === "ANOMALY"
                        ? "bg-red-500/10 border-red-500/35"
                        : "bg-emerald-500/10 border-emerald-500/30"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {latestSubmission.prediction === "ANOMALY" ? (
                          <AlertTriangle className="h-5 w-5 text-red-400" />
                        ) : (
                          <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                        )}
                        <span className="text-sm font-semibold text-white">
                          {latestSubmission.prediction === "ANOMALY"
                            ? "Anomaly Detected"
                            : "Operating Normally"}
                        </span>
                      </div>
                      <StatusBadge value={latestSubmission.prediction} />
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                      <div className="rounded-lg bg-[#080D18]/80 border border-slate-800/80 p-2.5">
                        <p className="text-[11px] text-slate-400">
                          Anomaly Score
                        </p>
                        <p className="font-mono text-sm font-semibold text-white">
                          {latestSubmission.anomaly_score}
                        </p>
                      </div>
                      <div className="rounded-lg bg-[#080D18]/80 border border-slate-800/80 p-2.5">
                        <p className="text-[11px] text-slate-400">
                          Prediction ID
                        </p>
                        <p className="font-mono text-sm font-semibold text-white">
                          #{latestSubmission.prediction_id}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-[#080D18]/80 border border-slate-800/80 px-3 py-2.5 text-xs">
                      <span className="flex items-center gap-2 text-slate-300">
                        <BellRing
                          className={`h-4 w-4 ${
                            latestSubmission.alert_generated
                              ? "text-red-400"
                              : "text-slate-500"
                          }`}
                        />
                        Alert Generated
                      </span>
                      {latestSubmission.alert_generated ? (
                        <Link
                          to="/alerts"
                          className="font-mono font-semibold text-red-300 hover:underline"
                        >
                          YES (Alert #{latestSubmission.alert_id})
                        </Link>
                      ) : (
                        <span className="font-mono text-emerald-400">NO</span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                <span>Persisted to readings &amp; predictions</span>
                <Link
                  to={`/machines/${selectedMachine?.id}`}
                  className="text-[#38BDF8] hover:underline"
                >
                  Inspect Asset Details
                </Link>
              </div>
            </div>
          </section>

          {/* Prediction History Table */}
          <section className="industrial-card overflow-hidden">
            <div className="border-b border-slate-800/80 px-5 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Prediction History — {selectedMachine?.name}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Persisted real-time telemetry classifications and scores
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400">
                {predictions.length} total
              </span>
            </div>

            {loadingHistory ? (
              <TableSkeleton rows={5} columns={5} />
            ) : predictions.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No prediction history yet"
                description="Send telemetry readings above or run your edge telemetry simulator to populate predictions."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800/90 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Anomaly Score</th>
                      <th className="py-3 px-4">Sensor Vector</th>
                      <th className="py-3 px-4">Predicted At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 text-xs">
                    {predictions.slice(0, 30).map((item) => (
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
                                  {key}:{" "}
                                  <strong className="text-white">{val}</strong>
                                  {selectedMachine?.parameters?.[key]
                                    ? ` ${selectedMachine.parameters[key]}`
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
        </>
      )}
    </div>
  );
}
