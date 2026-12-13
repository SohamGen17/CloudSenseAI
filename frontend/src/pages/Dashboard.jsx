import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Database,
  Power,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, useOutletContext } from "react-router-dom";
import { getAlerts, updateAlertStatus } from "../api/alertApi";
import { extractApiError } from "../api/axios";
import {
  getDashboardSummary,
  getMachineAnalytics,
  getPredictionTrends,
} from "../api/dashboardApi";
import AlertsTable from "../components/alerts/AlertsTable";
import KpiCard from "../components/common/KpiCard";
import { ErrorState } from "../components/common/StateFeedback";
import {
  MachineAnalyticsChart,
  PredictionDistributionChart,
  PredictionTrendsChart,
} from "../components/dashboard/DashboardCharts";
import PageHeader from "../components/layout/PageHeader";

export default function Dashboard() {
  const { refreshGlobalAlerts } = useOutletContext() || {};

  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [machineAnalytics, setMachineAnalytics] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [alertsError, setAlertsError] = useState("");
  const [updatingAlertId, setUpdatingAlertId] = useState(null);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");
    setAlertsError("");

    try {
      const [summaryRes, trendsRes, analyticsRes, alertsRes] =
        await Promise.all([
          getDashboardSummary(),
          getPredictionTrends(),
          getMachineAnalytics(),
          getAlerts(),
        ]);

      setSummary(summaryRes);
      setTrends(trendsRes?.trends || []);
      setMachineAnalytics(analyticsRes?.machines || []);
      setAlerts(alertsRes?.alerts || []);
    } catch (err) {
      const message = extractApiError(
        err,
        "Unable to retrieve dashboard telemetry."
      );
      setError(message);
      setAlertsError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const machineNameMap = useMemo(() => {
    const map = {};
    for (const item of machineAnalytics) {
      map[item.machine_id] = item.machine_name;
    }
    return map;
  }, [machineAnalytics]);

  async function handleAlertStatusUpdate(alertId, status) {
    setUpdatingAlertId(alertId);
    try {
      await updateAlertStatus(alertId, status);
      toast.success(`Alert marked as ${status.toLowerCase()}`);
      await Promise.all([
        fetchDashboardData(),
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

  const machineMetrics = summary?.machine_metrics || {};
  const telemetryMetrics = summary?.telemetry_metrics || {};
  const predictionMetrics = summary?.prediction_metrics || {};
  const alertMetrics = summary?.alert_metrics || {};

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operational Intelligence"
        title="Plant Fleet Overview"
        subtitle="Real-time predictive maintenance metrics, Isolation Forest anomaly trends, and active equipment alerts."
        actions={
          <>
            <button
              type="button"
              onClick={fetchDashboardData}
              disabled={loading}
              className="btn-secondary"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <Link to="/predictions" className="btn-primary">
              <Activity className="h-4 w-4" />
              Live Telemetry
            </Link>
          </>
        }
      />

      {error && !loading && (
        <ErrorState
          title="Dashboard telemetry unavailable"
          message={error}
          onRetry={fetchDashboardData}
        />
      )}

      {/* KPI Grid: 4 primary fleet/ML KPIs + 3 classification/alert KPIs */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label="Total Machines"
            value={machineMetrics.total_machines ?? 0}
            sublabel={`${machineMetrics.inactive_machines ?? 0} inactive`}
            icon={Cpu}
            tone="blue"
            loading={loading}
          />
          <KpiCard
            label="Active Machines"
            value={machineMetrics.active_machines ?? 0}
            sublabel="Monitored units"
            icon={Power}
            tone="cyan"
            loading={loading}
          />
          <KpiCard
            label="Total Sensor Readings"
            value={telemetryMetrics.total_readings ?? 0}
            sublabel="Ingested records"
            icon={Database}
            tone="blue"
            loading={loading}
          />
          <KpiCard
            label="Total Predictions"
            value={predictionMetrics.total_predictions ?? 0}
            sublabel="ML evaluations"
            icon={Activity}
            tone="cyan"
            loading={loading}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCard
            label="Normal Predictions"
            value={predictionMetrics.normal_predictions ?? 0}
            sublabel="Nominal operating state"
            icon={CheckCircle2}
            tone="emerald"
            loading={loading}
          />
          <KpiCard
            label="Anomaly Predictions"
            value={predictionMetrics.anomaly_predictions ?? 0}
            sublabel="Outliers flagged by Isolation Forest"
            icon={AlertTriangle}
            tone="red"
            loading={loading}
          />
          <KpiCard
            label="Open Alerts"
            value={alertMetrics.open_alerts ?? 0}
            sublabel={`${alertMetrics.acknowledged_alerts ?? 0} acknowledged • ${alertMetrics.resolved_alerts ?? 0} resolved`}
            icon={BellRing}
            tone={(alertMetrics.open_alerts ?? 0) > 0 ? "amber" : "emerald"}
            loading={loading}
          />
        </div>
      </section>

      {/* Primary Charts Row */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2">
          <PredictionTrendsChart trends={trends} loading={loading} />
        </div>
        <div>
          <PredictionDistributionChart
            normalCount={predictionMetrics.normal_predictions ?? 0}
            anomalyCount={predictionMetrics.anomaly_predictions ?? 0}
            loading={loading}
          />
        </div>
      </section>

      {/* Machine Analytics Chart */}
      <section>
        <MachineAnalyticsChart
          machines={machineAnalytics}
          loading={loading}
        />
      </section>

      {/* Recent Alerts Table */}
      <section className="industrial-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-800/80 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Recent Anomaly Alerts
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Latest equipment alerts generated by Isolation Forest scoring
            </p>
          </div>
          <Link
            to="/alerts"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#38BDF8] hover:underline"
          >
            Open Alert Center
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <AlertsTable
          alerts={alerts.slice(0, 8)}
          machineNameMap={machineNameMap}
          loading={loading}
          error={alertsError}
          onRetry={fetchDashboardData}
          onUpdateStatus={handleAlertStatusUpdate}
          updatingAlertId={updatingAlertId}
        />
      </section>
    </div>
  );
}
