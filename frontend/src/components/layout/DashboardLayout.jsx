import { useCallback, useEffect, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { Outlet } from "react-router-dom";
import { getAlerts } from "../../api/alertApi";
import { checkBackendHealth } from "../../api/authApi";
import { API_ORIGIN } from "../../api/axios";
import { getMachines } from "../../api/machineApi";
import { useAuth } from "../../context/AuthContext";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function DashboardLayout() {
  const { isSuperAdmin, welcomeState } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openAlerts, setOpenAlerts] = useState([]);
  const [globalMachines, setGlobalMachines] = useState([]);
  const [backendHealth, setBackendHealth] = useState({
    checking: true,
    online: true,
    latencyMs: null,
  });

  const refreshGlobalAlerts = useCallback(async () => {
    if (isSuperAdmin) return;
    try {
      const data = await getAlerts();
      const open = (data?.alerts || []).filter((item) => item.status === "OPEN");
      setOpenAlerts(open);
    } catch {
      // Page-level views handle detailed API error feedback
    }
  }, [isSuperAdmin]);

  const refreshGlobalMachines = useCallback(async () => {
    if (isSuperAdmin) return;
    try {
      const data = await getMachines();
      setGlobalMachines(Array.isArray(data) ? data : []);
    } catch {
      // Handled per-page
    }
  }, [isSuperAdmin]);

  const recheckHealth = useCallback(async () => {
    setBackendHealth((prev) => ({ ...prev, checking: true }));
    const started = performance.now();
    try {
      const res = await checkBackendHealth();
      const latencyMs = Math.round(performance.now() - started);
      setBackendHealth({
        checking: false,
        online: res?.status === "healthy",
        latencyMs,
      });
    } catch {
      setBackendHealth({
        checking: false,
        online: false,
        latencyMs: null,
      });
    }
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) {
      refreshGlobalAlerts();
      refreshGlobalMachines();
    } else {
      setOpenAlerts([]);
      setGlobalMachines([]);
    }
    recheckHealth();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        recheckHealth();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [isSuperAdmin, refreshGlobalAlerts, refreshGlobalMachines, recheckHealth]);

  const layoutMotionClass =
    welcomeState?.phase === "playing"
      ? "opacity-0"
      : welcomeState?.phase === "fading"
        ? "animate-login-reveal"
        : "opacity-100";

  return (
    <div className={`min-h-screen bg-[#080D18] text-[#F8FAFC] ${layoutMotionClass}`}>
      <Sidebar
        openAlertsCount={openAlerts.length}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        backendHealth={backendHealth}
        onRecheckHealth={recheckHealth}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          openAlertsCount={openAlerts.length}
          recentOpenAlerts={openAlerts}
          machines={globalMachines}
        />

        {!backendHealth.checking && !backendHealth.online && (
          <div className="bg-red-500/10 border-b border-red-500/30 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-red-200">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-red-400 shrink-0" />
                <span>
                  CloudSense-AI API server appears unreachable at{" "}
                  <code className="font-mono text-red-300">{API_ORIGIN}</code>.
                  Verify the backend service is online.
                </span>
              </div>
              <button
                type="button"
                onClick={recheckHealth}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-500/20 border border-red-500/35 px-2.5 py-1 text-[11px] font-medium text-red-200 hover:bg-red-500/30 transition-colors"
              >
                <RefreshCw className="h-3 w-3" />
                Reconnect
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1600px] w-full mx-auto">
          <Outlet
            context={{
              refreshGlobalAlerts,
              refreshGlobalMachines,
              globalMachines,
              backendHealth,
              recheckHealth,
            }}
          />
        </main>
      </div>
    </div>
  );
}
