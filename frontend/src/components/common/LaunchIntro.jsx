import MotionSplashOverlay from "./MotionSplashOverlay";

export default function LaunchIntro({ onFadingStart, onComplete }) {
  return (
    <MotionSplashOverlay
      ariaLabel="Launching CloudSense-AI"
      holdMs={1500}
      fadeMs={700}
      onFadingStart={onFadingStart}
      onComplete={onComplete}
    >
      <div className="animate-intro-fade-up flex flex-col items-center">
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] p-[1.5px] shadow-lg shadow-blue-500/25 mb-6">
          <div className="flex h-full w-full items-center justify-center rounded-[14.5px] bg-[#0B1220]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-9 w-9"
              aria-hidden="true"
            >
              <path
                d="M3 12h3.5l2.2-5.5 3.6 11 2.7-7.5 1.8 2H21"
                stroke="url(#cs-intro-grad)"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-wave-draw"
              />
              <circle cx="19.5" cy="12" r="1.6" fill="#06B6D4" />
              <defs>
                <linearGradient
                  id="cs-intro-grad"
                  x1="3"
                  y1="6"
                  x2="21"
                  y2="18"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop stopColor="#3B82F6" />
                  <stop offset="1" stopColor="#06B6D4" />
                </linearGradient>
              </defs>
            </svg>
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#F8FAFC]">
          CloudSense-AI
        </h1>
      </div>

      <p className="animate-intro-fade-up-delayed mt-2.5 text-xs sm:text-sm font-medium uppercase tracking-[0.22em] text-[#38BDF8]">
        Industrial Predictive Maintenance
      </p>

      <div className="animate-intro-fade-up-delayed mt-8 w-52 sm:w-64">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-slate-800/90">
          <div className="h-full w-full bg-gradient-to-r from-[#3B82F6] via-[#06B6D4] to-[#38BDF8] animate-intro-sweep" />
        </div>
        <p className="mt-2.5 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
          Initializing Telemetry Workspace
        </p>
      </div>
    </MotionSplashOverlay>
  );
}
