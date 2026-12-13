import { formatNumber } from "../../utils/formatters";

const TONE_MAP = {
  blue: {
    iconBg: "bg-[#3B82F6]/12 border-[#3B82F6]/25 text-[#60A5FA]",
    bar: "bg-[#3B82F6]",
  },
  cyan: {
    iconBg: "bg-[#06B6D4]/12 border-[#06B6D4]/25 text-[#22D3EE]",
    bar: "bg-[#06B6D4]",
  },
  emerald: {
    iconBg: "bg-emerald-500/12 border-emerald-500/25 text-emerald-400",
    bar: "bg-emerald-500",
  },
  amber: {
    iconBg: "bg-amber-500/12 border-amber-500/25 text-amber-400",
    bar: "bg-amber-500",
  },
  red: {
    iconBg: "bg-red-500/12 border-red-500/25 text-red-400",
    bar: "bg-red-500",
  },
};

export default function KpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "blue",
  loading = false,
}) {
  const palette = TONE_MAP[tone] || TONE_MAP.blue;

  return (
    <div className="industrial-card-hover relative overflow-hidden p-4">
      <div className={`absolute inset-x-0 top-0 h-[2px] ${palette.bar} opacity-75`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 truncate">
            {label}
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-20 rounded bg-slate-800 animate-pulse" />
          ) : (
            <p className="mt-1.5 text-2xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {formatNumber(value)}
            </p>
          )}
          {sublabel && (
            <p className="mt-1 text-xs text-slate-400 truncate">{sublabel}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${palette.iconBg}`}
          >
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
    </div>
  );
}
