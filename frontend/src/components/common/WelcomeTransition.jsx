import { Building2 } from "lucide-react";
import MotionSplashOverlay from "./MotionSplashOverlay";

export default function WelcomeTransition({
  companyName,
  onFadingStart,
  onComplete,
}) {
  return (
    <MotionSplashOverlay
      ariaLabel={`Welcome ${companyName}`}
      holdMs={1500}
      fadeMs={700}
      onFadingStart={onFadingStart}
      onComplete={onComplete}
    >
      <div className="animate-intro-fade-up flex flex-col items-center">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6]/25 to-[#06B6D4]/25 border border-[#3B82F6]/40 shadow-lg shadow-blue-500/15">
          <Building2 className="h-7 w-7 text-[#38BDF8]" />
        </div>

        <p className="text-sm sm:text-base font-medium uppercase tracking-[0.26em] text-[#38BDF8]">
          Welcome
        </p>
      </div>

      <h1 className="animate-intro-fade-up-delayed mt-2.5 text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC] max-w-2xl">
        {companyName}
      </h1>

      <div className="animate-intro-fade-up-delayed mt-8 w-52 sm:w-64">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-slate-800/90">
          <div className="h-full w-full bg-gradient-to-r from-[#3B82F6] via-[#06B6D4] to-[#38BDF8] animate-intro-sweep" />
        </div>
        <p className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
          Opening CloudSense-AI Workspace
        </p>
      </div>
    </MotionSplashOverlay>
  );
}
