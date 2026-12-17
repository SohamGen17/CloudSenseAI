import { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Cpu,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { extractApiError } from "../api/axios";
import BrandMark from "../components/common/BrandMark";
import { useAuth } from "../context/AuthContext";

export default function Login({ introPhase = "done" }) {
  const { login, isAuthenticated, isSuperAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (isAuthenticated) {
    return (
      <Navigate
        to={isSuperAdmin ? "/super-admin/tenants" : "/dashboard"}
        replace
      />
    );
  }

  const requestedPath = location.state?.from?.pathname;

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!email.trim() || !password) {
      setErrorMessage("Please enter both your email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      const profile = await login({
        email: email.trim(),
        password,
      });

      const isAdminUser = profile?.role === "super_admin";
      const targetPath = isAdminUser
        ? requestedPath?.startsWith("/super-admin") || requestedPath === "/settings"
          ? requestedPath
          : "/super-admin/tenants"
        : requestedPath && !requestedPath.startsWith("/super-admin")
          ? requestedPath
          : "/dashboard";

      navigate(targetPath, { replace: true });
    } catch (error) {
      setErrorMessage(
        extractApiError(error, "Authentication failed. Check your credentials.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  const loginMotionClass =
    introPhase === "playing"
      ? "opacity-0"
      : introPhase === "fading"
        ? "animate-login-reveal"
        : "opacity-100";

  return (
    <div
      className={`min-h-screen bg-[#080D18] industrial-grid-bg flex flex-col lg:flex-row ${loginMotionClass}`}
    >
      {/* Left architectural product panel */}
      <div className="hidden lg:flex lg:w-[46%] flex-col justify-between border-r border-slate-800/80 bg-[#0D1422]/90 p-10 xl:p-14 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#3B82F6]/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-72 w-72 rounded-full bg-[#06B6D4]/10 blur-3xl" />

        <div className="relative z-10">
          <BrandMark size="lg" />
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/25 px-3 py-1 text-xs font-medium text-[#60A5FA]">
            <Activity className="h-3.5 w-3.5" />
            Industrial Predictive Maintenance AIaaS
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-[#F8FAFC] leading-snug">
            Detect equipment anomalies before unplanned downtime occurs.
          </h1>

          <p className="text-sm leading-relaxed text-[#94A3B8]">
            Multi-tenant machine telemetry ingestion, per-asset Isolation Forest
            anomaly scoring, and real-time operational alerting built for plant
            reliability teams.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            <div className="flex items-start gap-3 rounded-xl bg-[#111C2D]/90 border border-slate-800 p-3.5">
              <Cpu className="h-4 w-4 text-[#06B6D4] mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-200">
                  Machine-Specific ML Models
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Train dedicated Isolation Forest baselines from historical CSV
                  sensor streams.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[#111C2D]/90 border border-slate-800 p-3.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-semibold text-slate-200">
                  Tenant-Isolated Operations
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Scoped JWT authentication isolates fleet assets, readings, and
                  alerts per organization.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500 font-mono">
          CLOUDSENSE-AI PLATFORM • TELEMETRY &amp; ANOMALY ENGINE
        </p>
      </div>

      {/* Right login form */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden flex justify-center">
            <BrandMark size="lg" />
          </div>

          <div className="industrial-card p-7 sm:p-8 shadow-panel">
            <div className="mb-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8]">
                Operator Sign In
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[#F8FAFC]">
                Access your plant workspace
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Authenticate with your organization administrator credentials.
              </p>
            </div>

            {errorMessage && (
              <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="industrial-input pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="industrial-input pl-10 pr-10"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full mt-2"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  <>
                    Sign In to Workspace
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 border-t border-slate-800/80 pt-5 text-center">
              <p className="text-xs text-slate-400">
                New industrial organization?{" "}
                <Link
                  to="/register"
                  className="font-medium text-[#38BDF8] hover:text-cyan-300 hover:underline"
                >
                  Register tenant account
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
