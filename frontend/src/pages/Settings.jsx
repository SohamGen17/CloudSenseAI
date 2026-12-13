import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Server,
  ShieldCheck,
  User,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { checkBackendHealth } from "../api/authApi";
import { API_BASE_URL, extractApiError } from "../api/axios";
import PageHeader from "../components/layout/PageHeader";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/formatters";

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [healthState, setHealthState] = useState({
    checking: true,
    healthy: false,
    latencyMs: null,
    payload: null,
    error: "",
  });

  const runHealthCheck = useCallback(async () => {
    setHealthState((prev) => ({ ...prev, checking: true, error: "" }));
    const started = performance.now();
    try {
      const data = await checkBackendHealth();
      const latencyMs = Math.round(performance.now() - started);
      setHealthState({
        checking: false,
        healthy: data?.status === "healthy",
        latencyMs,
        payload: data,
        error: "",
      });
    } catch (err) {
      setHealthState({
        checking: false,
        healthy: false,
        latencyMs: null,
        payload: null,
        error: extractApiError(err, "Backend health check failed."),
      });
    }
  }, []);

  useEffect(() => {
    runHealthCheck();
  }, [runHealthCheck]);

  function handleLogout() {
    logout(true);
    navigate("/login", { replace: true });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Configuration"
        title="Organization & Platform Settings"
        subtitle="Inspect authenticated tenant identity, JWT session security, and CloudSense-AI backend connectivity."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Tenant & User Profile */}
        <section className="industrial-card p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Tenant &amp; Operator Identity
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Active multi-tenant workspace context from JWT claims
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-800/80 text-xs">
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-400">Organization Name</dt>
              <dd className="font-semibold text-slate-100">
                {user?.company_name || "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-400">Organization ID</dt>
              <dd className="font-mono text-slate-200">
                ORG-{String(user?.organization_id || 0).padStart(4, "0")}
              </dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-1.5 text-slate-400">
                <User className="h-3.5 w-3.5" />
                Operator Name
              </dt>
              <dd className="font-medium text-slate-100">{user?.name || "—"}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-400">User ID</dt>
              <dd className="font-mono text-slate-200">#{user?.user_id || "—"}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-slate-400">Assigned Role</dt>
              <dd className="rounded bg-[#3B82F6]/15 border border-[#3B82F6]/30 px-2 py-0.5 font-mono text-[11px] uppercase text-[#60A5FA]">
                {user?.role || "admin"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Backend API & Security Diagnostics */}
        <section className="industrial-card p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#06B6D4]/15 border border-[#06B6D4]/30 text-[#22D3EE]">
                  <Server className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">
                    API &amp; ML Engine Connectivity
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Live FastAPI backend health &amp; session state
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={runHealthCheck}
                disabled={healthState.checking}
                className="btn-secondary py-1.5 px-3 text-xs"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    healthState.checking ? "animate-spin" : ""
                  }`}
                />
                Probe
              </button>
            </div>

            <div className="rounded-xl bg-[#080D18] border border-slate-800 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">API Base URL</span>
                <code className="font-mono text-[#38BDF8] break-all">
                  {API_BASE_URL}
                </code>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Service Health</span>
                {healthState.checking ? (
                  <span className="text-slate-400">Checking...</span>
                ) : healthState.healthy ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Healthy ({healthState.latencyMs} ms)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-red-400 font-medium">
                    <XCircle className="h-3.5 w-3.5" />
                    Unreachable
                  </span>
                )}
              </div>

              {healthState.error && (
                <p className="text-[11px] text-red-400">{healthState.error}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  Bearer Token Status
                </span>
                <span className="font-mono text-emerald-400">Active (JWT)</span>
              </div>

              {user?.expires_at && (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <Activity className="h-3.5 w-3.5" />
                    Session Expires
                  </span>
                  <span className="font-mono text-slate-300">
                    {formatDateTime(user.expires_at)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-4 flex items-center justify-between">
            <p className="text-xs text-slate-400">
              End current authenticated session on this browser
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/30 px-4 py-2 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
