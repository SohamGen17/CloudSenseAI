import {
  Activity,
  Bell,
  Building2,
  Cpu,
  Database,
  Globe,
  LayoutDashboard,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import BrandMark from "../common/BrandMark";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/machines", label: "Machines", icon: Cpu },
  { to: "/data-management", label: "Data Management", icon: Database },
  { to: "/predictions", label: "Predictions", icon: Activity },
  { to: "/alerts", label: "Alerts", icon: Bell, showAlertBadge: true },
  { to: "/settings", label: "Settings", icon: Settings },
];

const SUPER_ADMIN_ITEMS = [
  { to: "/super-admin/tenants", label: "Tenant Directory", icon: Building2 },
  { to: "/super-admin/catalog", label: "Global Catalog", icon: Globe },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({
  openAlertsCount = 0,
  mobileOpen = false,
  onCloseMobile,
  backendHealth = { checking: true, online: true, latencyMs: null },
  onRecheckHealth,
}) {
  const { user, isSuperAdmin } = useAuth();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0D1422] border-r border-slate-800/80">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
        <BrandMark size="md" />
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-5">
        {isSuperAdmin ? (
          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8]">
              Platform Governance
            </p>
            <nav className="space-y-1">
              {SUPER_ADMIN_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? "bg-[#06B6D4]/15 text-[#F8FAFC] border border-[#06B6D4]/35 shadow-sm"
                          : "text-slate-400 border border-transparent hover:bg-slate-800/50 hover:text-slate-200"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 transition-colors ${
                            isActive
                              ? "text-[#22D3EE]"
                              : "text-slate-400 group-hover:text-slate-200"
                          }`}
                        />
                        <span>{item.label}</span>
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        ) : (
          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              Platform Operations
            </p>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                        isActive
                          ? "bg-[#3B82F6]/15 text-[#F8FAFC] border border-[#3B82F6]/30 shadow-sm"
                          : "text-slate-400 border border-transparent hover:bg-slate-800/50 hover:text-slate-200"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-3">
                          <Icon
                            className={`h-4 w-4 transition-colors ${
                              isActive
                                ? "text-[#38BDF8]"
                                : "text-slate-400 group-hover:text-slate-200"
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.showAlertBadge && openAlertsCount > 0 && (
                          <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-red-500/20 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-400 border border-red-500/30">
                            {openAlertsCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Tenant & API Health Footer */}
      <div className="border-t border-slate-800/80 p-4 space-y-2.5">
        <div className="rounded-lg bg-[#080D18] border border-slate-800/90 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {isSuperAdmin ? "Super Admin" : "Tenant Workspace"}
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Active
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-semibold text-slate-200">
            {user?.company_name || "Organization"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
            ORG-{String(user?.organization_id || 0).padStart(4, "0")}
          </p>

          <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
            <span className="text-slate-400">API Engine</span>
            <button
              type="button"
              onClick={onRecheckHealth}
              title="Click to probe backend /health"
              className="inline-flex items-center gap-1.5 font-mono hover:opacity-80 transition-opacity"
            >
              {backendHealth.checking ? (
                <>
                  <RefreshCw className="h-3 w-3 text-slate-400 animate-spin" />
                  <span className="text-slate-400">Checking</span>
                </>
              ) : backendHealth.online ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="text-emerald-400">
                    Online
                    {backendHealth.latencyMs !== null
                      ? ` • ${backendHealth.latencyMs}ms`
                      : ""}
                  </span>
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
                  <span className="text-red-400">Offline</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-64 max-w-[80vw]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
