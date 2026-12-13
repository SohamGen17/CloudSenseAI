import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { getAlerts } from "../../api/alertApi";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function DashboardLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openAlerts, setOpenAlerts] = useState([]);

  const refreshGlobalAlerts = useCallback(async () => {
    try {
      const data = await getAlerts();
      const open = (data?.alerts || []).filter((item) => item.status === "OPEN");
      setOpenAlerts(open);
    } catch {
      // Page-level views handle detailed API error feedback
    }
  }, []);

  useEffect(() => {
    refreshGlobalAlerts();
  }, [refreshGlobalAlerts]);

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F8FAFC]">
      <Sidebar
        openAlertsCount={openAlerts.length}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          openAlertsCount={openAlerts.length}
          recentOpenAlerts={openAlerts}
        />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1600px] w-full mx-auto">
          <Outlet context={{ refreshGlobalAlerts }} />
        </main>
      </div>
    </div>
  );
}
