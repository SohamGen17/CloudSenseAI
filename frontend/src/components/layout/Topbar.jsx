import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  CornerDownLeft,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { formatRelativeTime } from "../../utils/formatters";
import BrandMark from "../common/BrandMark";
import StatusBadge from "../common/StatusBadge";

const BASE_ROUTES = [
  { label: "Overview Dashboard", path: "/dashboard", hint: "KPIs & Analytics", kind: "Module" },
  { label: "Registered Machines", path: "/machines", hint: "Asset Fleet", kind: "Module" },
  { label: "Data Management", path: "/data-management", hint: "CSV Upload & ML Train", kind: "Module" },
  { label: "Live Telemetry & Predictions", path: "/predictions", hint: "Real-Time Inference", kind: "Module" },
  { label: "Alert Center", path: "/alerts", hint: "Triage & Resolution", kind: "Module" },
  { label: "Workspace Settings", path: "/settings", hint: "Org & API Diagnostics", kind: "Module" },
];

const SUPER_ADMIN_ROUTES = [
  { label: "Tenant Directory", path: "/super-admin/tenants", hint: "Organizations & Governance", kind: "Module" },
  { label: "Global Catalog", path: "/super-admin/catalog", hint: "Shared Machine Categories", kind: "Module" },
  { label: "Platform Settings", path: "/settings", hint: "Session & API Diagnostics", kind: "Module" },
];

export default function Topbar({
  onOpenMobileMenu,
  openAlertsCount = 0,
  recentOpenAlerts = [],
  machines = [],
}) {
  const { user, isSuperAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchFocused(false);
      }
    }

    function handleGlobalShortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleGlobalShortcut);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleGlobalShortcut);
    };
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const machineHits = isSuperAdmin
      ? []
      : machines
          .filter((m) => {
            const sensorKeys = Object.keys(m.parameters || {}).join(" ").toLowerCase();
            return (
              m.name.toLowerCase().includes(q) ||
              String(m.id).includes(q) ||
              sensorKeys.includes(q)
            );
          })
          .slice(0, 5)
          .map((m) => ({
            label: m.name,
            path: `/machines/${m.id}`,
            hint: `ID #${m.id} • ${Object.keys(m.parameters || {}).join(", ")}`,
            kind: "Machine",
            status: m.status,
          }));

    const availableRoutes = isSuperAdmin ? SUPER_ADMIN_ROUTES : BASE_ROUTES;

    const routeHits = availableRoutes.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
    );

    return [...machineHits, ...routeHits];
  }, [searchQuery, machines, isSuperAdmin]);

  useEffect(() => {
    setActiveIndex(0);
  }, [searchQuery]);

  function handleSelectResult(result) {
    if (!result) return;
    navigate(result.path);
    setSearchQuery("");
    setSearchFocused(false);
    searchInputRef.current?.blur();
  }

  function handleSearchKeyDown(event) {
    if (event.key === "Escape") {
      setSearchFocused(false);
      searchInputRef.current?.blur();
      return;
    }

    if (!searchResults.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(
        (prev) => (prev - 1 + searchResults.length) % searchResults.length
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      handleSelectResult(searchResults[activeIndex]);
    }
  }

  const initials = (user?.name || "A")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  function handleLogout() {
    setProfileOpen(false);
    logout(true);
    navigate("/login", { replace: true });
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#080D18]/90 px-4 sm:px-6 backdrop-blur-md">
      {/* Left: Mobile toggle + Org context */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="lg:hidden">
          <BrandMark size="sm" showText={false} />
        </div>

        <div className="hidden sm:flex items-center gap-2 rounded-lg bg-[#0D1422] border border-slate-800 px-3 py-1.5">
          {isSuperAdmin ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-[#22D3EE] shrink-0" />
              <span className="text-xs font-medium text-slate-200 truncate max-w-[200px]">
                Platform Governance
              </span>
            </>
          ) : (
            <>
              <Building2 className="h-3.5 w-3.5 text-[#06B6D4] shrink-0" />
              <span className="text-xs font-medium text-slate-200 truncate max-w-[200px]">
                {user?.company_name || "Industrial Tenant"}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Center: Asset & Module Quick Search */}
      <div ref={searchRef} className="relative hidden md:block w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={handleSearchKeyDown}
          placeholder={
            isSuperAdmin
              ? "Search governance modules (tenants, catalog, settings)..."
              : "Search machines, sensors, or modules..."
          }
          className="w-full rounded-lg bg-[#0D1422] border border-slate-800 pl-9 pr-14 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-[#3B82F6]/60 focus:ring-1 focus:ring-[#3B82F6]/30 transition-colors"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-slate-800/90 border border-slate-700/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
          Ctrl+K
        </kbd>

        {searchFocused && searchQuery.trim() && (
          <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden z-40">
            {searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-400">
                No machines or modules match &ldquo;{searchQuery.trim()}&rdquo;.
              </div>
            ) : (
              searchResults.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={`${item.kind}-${item.path}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelectResult(item)}
                    className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors ${
                      isSelected ? "bg-slate-800/85" : "hover:bg-slate-800/50"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.kind === "Machine" ? (
                        <Cpu className="h-3.5 w-3.5 text-[#06B6D4] shrink-0" />
                      ) : (
                        <LayoutDashboard className="h-3.5 w-3.5 text-[#60A5FA] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-100 truncate">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {item.hint}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.status && (
                        <StatusBadge value={item.status} showDot={false} />
                      )}
                      {isSelected && (
                        <CornerDownLeft className="h-3.5 w-3.5 text-slate-400" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Right: Notifications & Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications dropdown (tenant operators only) */}
        {!isSuperAdmin && (
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-[#0D1422] border border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
              aria-label="Open alert notifications"
            >
              <Bell className="h-4 w-4" />
              {openAlertsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 font-mono text-[10px] font-bold text-white shadow">
                  {openAlertsCount > 99 ? "99+" : openAlertsCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden z-40">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      Open Anomaly Alerts
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {openAlertsCount} active requiring triage
                    </p>
                  </div>
                  <Link
                    to="/alerts"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-medium text-[#38BDF8] hover:underline"
                  >
                    View all
                  </Link>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
                  {recentOpenAlerts.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                      No open alerts at this time.
                    </div>
                  ) : (
                    recentOpenAlerts.slice(0, 5).map((alert) => (
                      <Link
                        key={alert.id}
                        to="/alerts"
                        onClick={() => setNotifOpen(false)}
                        className="block px-4 py-3 hover:bg-slate-800/50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge value={alert.severity} showDot={false} />
                          <span className="text-[11px] text-slate-500">
                            {formatRelativeTime(alert.created_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-200 line-clamp-2">
                          {alert.message}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* User profile dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex items-center gap-2.5 rounded-lg bg-[#0D1422] border border-slate-800 pl-2 pr-2.5 py-1.5 hover:border-slate-700 transition-colors"
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] text-[11px] font-bold text-white">
              {initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-medium text-slate-200 max-w-[120px] truncate">
                {user?.name || "Operator"}
              </p>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">
                {user?.role || "admin"}
              </p>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#111C2D] border border-slate-700/60 shadow-panel overflow-hidden z-40">
              <div className="border-b border-slate-800 px-4 py-3">
                <p className="text-xs font-semibold text-slate-100 truncate">
                  {user?.name}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {user?.company_name}
                </p>
                <div className="mt-1.5 inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
                  <ShieldCheck className="h-3 w-3" />
                  JWT Authenticated
                </div>
              </div>

              <div className="p-1.5 space-y-0.5">
                <Link
                  to="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-slate-300 hover:bg-slate-800/70 hover:text-white transition-colors"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  Workspace Settings
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
