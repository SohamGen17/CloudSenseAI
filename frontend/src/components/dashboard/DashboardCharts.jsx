import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, BarChart3, PieChart as PieIcon } from "lucide-react";
import { formatNumber, formatShortDate } from "../../utils/formatters";
import { EmptyState, LoadingState } from "../common/StateFeedback";

function ChartTooltip({ active, payload, label, isDateLabel = false }) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg bg-[#0D1422] border border-slate-700/80 px-3.5 py-2.5 shadow-panel text-xs">
      {label !== undefined && label !== null && (
        <p className="font-semibold text-slate-200 mb-1.5">
          {isDateLabel ? formatShortDate(label) : label}
        </p>
      )}
      <div className="space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.dataKey || entry.name}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-slate-300">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.payload?.fill }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-semibold text-slate-100 tabular-nums">
              {formatNumber(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PredictionTrendsChart({ trends = [], loading = false }) {
  return (
    <div className="industrial-card p-5 flex flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Prediction Trends
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Daily normal, anomaly, and total inference volume
          </p>
        </div>
        <span className="rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-400">
          {trends.length} {trends.length === 1 ? "day" : "days"}
        </span>
      </div>

      <div className="h-72 w-full">
        {loading ? (
          <LoadingState label="Loading trend telemetry..." />
        ) : trends.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No prediction trends yet"
            description="Submit machine telemetry or run predictions to generate time-series trend data."
          />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trends}
              margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
            >
              <defs>
                <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradNormal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22C55E" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#22C55E" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradAnomaly" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="rgba(148, 163, 184, 0.1)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={{ stroke: "rgba(148, 163, 184, 0.15)" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip isDateLabel />} />
              <Legend
                wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Total Predictions"
                stroke="#3B82F6"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gradTotal)"
              />
              <Area
                type="monotone"
                dataKey="normal"
                name="Normal"
                stroke="#22C55E"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gradNormal)"
              />
              <Area
                type="monotone"
                dataKey="anomaly"
                name="Anomaly"
                stroke="#EF4444"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#gradAnomaly)"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function PredictionDistributionChart({
  normalCount = 0,
  anomalyCount = 0,
  loading = false,
}) {
  const total = normalCount + anomalyCount;
  const chartData = [
    { name: "Normal", value: normalCount, color: "#22C55E" },
    { name: "Anomaly", value: anomalyCount, color: "#EF4444" },
  ];

  const anomalyRate =
    total > 0 ? ((anomalyCount / total) * 100).toFixed(1) : "0.0";

  return (
    <div className="industrial-card p-5 flex flex-col">
      <div className="mb-4">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">
          Prediction Distribution
        </h2>
        <p className="text-xs text-[#94A3B8]">
          Normal vs Anomaly classification ratio
        </p>
      </div>

      <div className="relative h-64 w-full flex items-center justify-center">
        {loading ? (
          <LoadingState label="Computing distribution..." />
        ) : total === 0 ? (
          <EmptyState
            icon={PieIcon}
            title="No predictions recorded"
            description="Distribution chart will populate once the ML engine evaluates telemetry."
          />
        ) : (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={88}
                  paddingAngle={normalCount > 0 && anomalyCount > 0 ? 4 : 0}
                  dataKey="value"
                  stroke="none"
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xl font-semibold text-[#F8FAFC] tabular-nums">
                {formatNumber(total)}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-slate-400">
                Total
              </span>
            </div>
          </>
        )}
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-800/80 pt-3.5">
        <div className="rounded-lg bg-[#080D18] border border-slate-800 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
            Normal
          </div>
          <p className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {formatNumber(normalCount)}
          </p>
        </div>
        <div className="rounded-lg bg-[#080D18] border border-slate-800 px-3 py-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#EF4444]" />
              Anomaly
            </span>
            <span className="font-mono text-red-400">{anomalyRate}%</span>
          </div>
          <p className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
            {formatNumber(anomalyCount)}
          </p>
        </div>
      </div>
    </div>
  );
}

export function MachineAnalyticsChart({ machines = [], loading = false }) {
  return (
    <div className="industrial-card p-5">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Machine Analytics
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Per-asset prediction breakdown and open alerts across your fleet
          </p>
        </div>
        <span className="rounded-md bg-[#080D18] border border-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-400 self-start sm:self-auto">
          {machines.length} {machines.length === 1 ? "asset" : "assets"}
        </span>
      </div>

      <div className="h-72 w-full">
        {loading ? (
          <LoadingState label="Loading machine analytics..." />
        ) : machines.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No machines registered"
            description="Register an industrial asset to view comparative prediction and alert metrics."
          />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={machines}
              margin={{ top: 8, right: 12, left: -14, bottom: 0 }}
            >
              <CartesianGrid
                stroke="rgba(148, 163, 184, 0.1)"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="machine_name"
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={{ stroke: "rgba(148, 163, 184, 0.15)" }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                stroke="#64748B"
                tick={{ fill: "#94A3B8", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }} />
              <Bar
                dataKey="total_predictions"
                name="Total Predictions"
                fill="#3B82F6"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="normal_predictions"
                name="Normal Predictions"
                fill="#22C55E"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="anomaly_predictions"
                name="Anomaly Predictions"
                fill="#EF4444"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
              <Bar
                dataKey="open_alerts"
                name="Open Alerts"
                fill="#F59E0B"
                radius={[4, 4, 0, 0]}
                maxBarSize={32}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
