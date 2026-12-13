import { useCallback, useState } from "react";
import { Toaster } from "react-hot-toast";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import LaunchIntro from "./components/common/LaunchIntro";
import WelcomeTransition from "./components/common/WelcomeTransition";
import DashboardLayout from "./components/layout/DashboardLayout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Alerts from "./pages/Alerts";
import Dashboard from "./pages/Dashboard";
import DataManagement from "./pages/DataManagement";
import Login from "./pages/Login";
import MachineDetails from "./pages/MachineDetails";
import Machines from "./pages/Machines";
import Predictions from "./pages/Predictions";
import Register from "./pages/Register";
import Settings from "./pages/Settings";
import ProtectedRoute from "./routes/ProtectedRoute";
import { getAccessToken } from "./utils/authStorage";

function getInitialIntroPhase() {
  if (typeof window === "undefined") return "done";
  const hasToken = Boolean(getAccessToken());
  const path = window.location.pathname;
  const isAuthLanding = path === "/" || path === "/login";
  return !hasToken && isAuthLanding ? "playing" : "done";
}

function AppShell() {
  const { welcomeState, startWelcomeFade, dismissWelcome } = useAuth();
  const [introPhase, setIntroPhase] = useState(getInitialIntroPhase);

  const handleIntroFadingStart = useCallback(() => {
    setIntroPhase((prev) => (prev === "playing" ? "fading" : prev));
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroPhase("done");
  }, []);

  return (
    <BrowserRouter>
      {introPhase !== "done" && (
        <LaunchIntro
          onFadingStart={handleIntroFadingStart}
          onComplete={handleIntroComplete}
        />
      )}

      {welcomeState && (
        <WelcomeTransition
          companyName={welcomeState.companyName}
          onFadingStart={startWelcomeFade}
          onComplete={dismissWelcome}
        />
      )}

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3800,
          style: {
            background: "#111C2D",
            color: "#F8FAFC",
            border: "1px solid rgba(148, 163, 184, 0.2)",
            fontSize: "13px",
          },
        }}
      />
      <Routes>
        <Route path="/login" element={<Login introPhase={introPhase} />} />
        <Route path="/register" element={<Register />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/machines" element={<Machines />} />
            <Route path="/machines/:machineId" element={<MachineDetails />} />
            <Route path="/data-management" element={<DataManagement />} />
            <Route path="/predictions" element={<Predictions />} />
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Route>

        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
