import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  User,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { checkBackendHealth, updateAccountCredentials } from "../api/authApi";
import { API_BASE_URL, extractApiError } from "../api/axios";
import PageHeader from "../components/layout/PageHeader";
import { useAuth } from "../context/AuthContext";
import { formatDateTime } from "../utils/formatters";

export default function Settings() {
  const { user, isSuperAdmin, refreshSession, logout } = useAuth();
  const navigate = useNavigate();

  const [healthState, setHealthState] = useState({
    checking: true,
    healthy: false,
    latencyMs: null,
    payload: null,
    error: "",
  });

  const [displayName, setDisplayName] = useState(user?.name || "");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");

  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const [savingCredentials, setSavingCredentials] = useState(false);
  const [credError, setCredError] = useState("");
  const [credSuccess, setCredSuccess] = useState("");

  useEffect(() => {
    setDisplayName(user?.name || "");
  }, [user?.name]);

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

  async function handleUpdateCredentials(event) {
    event.preventDefault();
    setCredError("");
    setCredSuccess("");

    const trimmedEmail = newEmail.trim();
    const trimmedName = displayName.trim();
    const nameChanged = Boolean(trimmedName && trimmedName !== (user?.name || ""));

    if (!currentPassword) {
      setCredError("Enter your current password to authorize changes.");
      return;
    }

    if (!trimmedEmail && !newPassword && !nameChanged) {
      setCredError(
        "Enter a new email address, new password, or updated display name."
      );
      return;
    }

    if (trimmedName && trimmedName.length < 2) {
      setCredError("Display name must be at least 2 characters.");
      return;
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        setCredError("New password must be at least 8 characters long.");
        return;
      }
      if (newPassword !== confirmPassword) {
        setCredError("New password and confirmation do not match.");
        return;
      }
    }

    const payload = {
      current_password: currentPassword,
    };
    if (trimmedEmail) payload.new_email = trimmedEmail;
    if (newPassword) payload.new_password = newPassword;
    if (nameChanged) payload.name = trimmedName;

    setSavingCredentials(true);
    try {
      const res = await updateAccountCredentials(payload);
      refreshSession(res);
      setNewEmail("");
      setNewPassword("");
      setConfirmPassword("");
      setCurrentPassword("");
      setCredSuccess(
        res.message || "Account credentials updated successfully."
      );
      toast.success("Account credentials updated");
    } catch (err) {
      setCredError(
        extractApiError(err, "Failed to update account credentials.")
      );
    } finally {
      setSavingCredentials(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={isSuperAdmin ? "Platform Settings" : "Workspace Configuration"}
        title={
          isSuperAdmin
            ? "Account & Platform Settings"
            : "Organization & Platform Settings"
        }
        subtitle="Manage your account credentials, inspect authenticated identity, and verify CloudSense-AI backend connectivity."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Identity Profile */}
        <section className="industrial-card p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                {isSuperAdmin
                  ? "Super Admin Identity"
                  : "Tenant & Operator Identity"}
              </h2>
              <p className="text-xs text-[#94A3B8]">
                Active authenticated session claims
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
                Account Name
              </dt>
              <dd className="font-medium text-slate-100">{user?.name || "—"}</dd>
            </div>
            {user?.email && (
              <div className="flex items-center justify-between py-3">
                <dt className="flex items-center gap-1.5 text-slate-400">
                  <Mail className="h-3.5 w-3.5" />
                  Login Email
                </dt>
                <dd className="font-mono text-slate-200">{user.email}</dd>
              </div>
            )}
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

      {/* Account Security & Credentials Form */}
      <section className="industrial-card p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3B82F6]/15 border border-[#3B82F6]/30 text-[#60A5FA]">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Account Security &amp; Login Credentials
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Update your login email, password, or display name. Current
              password verification is required.
            </p>
          </div>
        </div>

        {credError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
            <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <span>{credError}</span>
          </div>
        )}

        {credSuccess && (
          <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{credSuccess}</span>
          </div>
        )}

        <form onSubmit={handleUpdateCredentials} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Display Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="settings-display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your display name"
                  className="industrial-input pl-10"
                  disabled={savingCredentials}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-new-email"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                New Login Email (Optional)
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="settings-new-email"
                  type="email"
                  autoComplete="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder={user?.email || "Leave blank to keep current email"}
                  className="industrial-input pl-10"
                  disabled={savingCredentials}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="settings-current-pw"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Current Password <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="settings-current-pw"
                  type={showCurrentPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Required to confirm"
                  className="industrial-input pl-10 pr-10"
                  disabled={savingCredentials}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label={
                    showCurrentPw ? "Hide current password" : "Show current password"
                  }
                >
                  {showCurrentPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-new-pw"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                New Password (Min 8 chars)
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="settings-new-pw"
                  type={showNewPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="industrial-input pl-10 pr-10"
                  disabled={savingCredentials}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label={
                    showNewPw ? "Hide new password" : "Show new password"
                  }
                >
                  {showNewPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="settings-confirm-pw"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  id="settings-confirm-pw"
                  type={showConfirmPw ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="industrial-input pl-10 pr-10"
                  disabled={savingCredentials || !newPassword}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label={
                    showConfirmPw
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
            <button
              type="submit"
              disabled={savingCredentials}
              className="btn-primary"
            >
              <Save className="h-4 w-4" />
              {savingCredentials ? "Updating Credentials..." : "Save Credentials"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
