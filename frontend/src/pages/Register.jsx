import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Factory,
  Lock,
  Mail,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { extractApiError } from "../api/axios";
import BrandMark from "../components/common/BrandMark";
import { useAuth } from "../context/AuthContext";

const INDUSTRY_SUGGESTIONS = [
  "Manufacturing",
  "Energy & Utilities",
  "Automotive",
  "Chemical Processing",
  "Food & Beverage",
  "Pharmaceuticals",
];

export default function Register() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    company_name: "",
    industry: "",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (
      !form.company_name.trim() ||
      !form.industry.trim() ||
      !form.name.trim() ||
      !form.email.trim() ||
      !form.password
    ) {
      setErrorMessage("Please fill in all required organization and admin fields.");
      return;
    }

    if (form.password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        company_name: form.company_name.trim(),
        industry: form.industry.trim(),
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      toast.success("Organization registered. Sign in to continue.");
      navigate("/login", { replace: true });
    } catch (error) {
      setErrorMessage(
        extractApiError(error, "Registration failed. Please verify your details.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#080D18] industrial-grid-bg flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-7 flex justify-center">
          <BrandMark size="lg" />
        </div>

        <div className="industrial-card p-7 sm:p-8 shadow-panel">
          <div className="mb-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8]">
              Multi-Tenant Onboarding
            </p>
            <h1 className="mt-1 text-xl font-semibold text-[#F8FAFC]">
              Register your organization
            </h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Provision an isolated predictive maintenance workspace and
              administrator account.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-company"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Company Name
                </label>
                <div className="relative">
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-company"
                    type="text"
                    value={form.company_name}
                    onChange={(e) => handleChange("company_name", e.target.value)}
                    placeholder="Apex Precision Systems"
                    className="industrial-input pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-industry"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Industry
                </label>
                <div className="relative">
                  <Factory className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-industry"
                    type="text"
                    list="industry-options"
                    value={form.industry}
                    onChange={(e) => handleChange("industry", e.target.value)}
                    placeholder="Manufacturing"
                    className="industrial-input pl-10"
                    disabled={submitting}
                    required
                  />
                  <datalist id="industry-options">
                    {INDUSTRY_SUGGESTIONS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Administrator Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    placeholder="Elena Vance"
                    className="industrial-input pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Administrator Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="admin@company.com"
                    className="industrial-input pl-10"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Password (min 8 chars)
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={form.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    placeholder="••••••••"
                    className="industrial-input pl-10 pr-10"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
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

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                  <input
                    id="reg-confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={form.confirmPassword}
                    onChange={(e) =>
                      handleChange("confirmPassword", e.target.value)
                    }
                    placeholder="••••••••"
                    className="industrial-input pl-10 pr-10"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    aria-label={
                      showConfirmPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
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
                  Provisioning Workspace...
                </>
              ) : (
                <>
                  Create Organization Account
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800/80 pt-5 text-center">
            <p className="text-xs text-slate-400">
              Already registered?{" "}
              <Link
                to="/login"
                className="font-medium text-[#38BDF8] hover:text-cyan-300 hover:underline"
              >
                Sign in to your workspace
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
