const BADGE_STYLES = {
  // Machine statuses
  active: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  inactive: "bg-slate-500/10 text-slate-300 border-slate-500/25",
  maintenance: "bg-amber-500/10 text-amber-400 border-amber-500/25",

  // Predictions
  NORMAL: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
  ANOMALY: "bg-red-500/15 text-red-400 border-red-500/35",

  // Alert statuses
  OPEN: "bg-red-500/15 text-red-400 border-red-500/35",
  ACKNOWLEDGED: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  RESOLVED: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",

  // Severities
  HIGH: "bg-red-500/15 text-red-400 border-red-500/35",
  CRITICAL: "bg-red-600/20 text-red-300 border-red-500/45",
  MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  LOW: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
};

const DOT_STYLES = {
  active: "bg-emerald-400",
  inactive: "bg-slate-400",
  maintenance: "bg-amber-400",
  NORMAL: "bg-emerald-400",
  ANOMALY: "bg-red-400 animate-pulse",
  OPEN: "bg-red-400 animate-pulse",
  ACKNOWLEDGED: "bg-amber-400",
  RESOLVED: "bg-emerald-400",
  HIGH: "bg-red-400",
  CRITICAL: "bg-red-400",
  MEDIUM: "bg-amber-400",
  LOW: "bg-cyan-400",
};

export default function StatusBadge({ value, showDot = true, className = "" }) {
  const key = String(value || "unknown");
  const normalized = BADGE_STYLES[key]
    ? key
    : key.toUpperCase() in BADGE_STYLES
      ? key.toUpperCase()
      : key.toLowerCase();

  const style =
    BADGE_STYLES[normalized] ||
    "bg-slate-500/10 text-slate-300 border-slate-500/25";
  const dotStyle = DOT_STYLES[normalized] || "bg-slate-400";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${style} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${dotStyle}`} />}
      <span>{key}</span>
    </span>
  );
}
