export default function BrandMark({ size = "md", showText = true }) {
  const sizes = {
    sm: "h-8 w-8",
    md: "h-9 w-9",
    lg: "h-11 w-11",
  };

  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`${sizes[size] || sizes.md} relative flex items-center justify-center rounded-lg bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] p-[1px] shadow-sm shadow-blue-500/20`}
      >
        <div className="flex h-full w-full items-center justify-center rounded-[7px] bg-[#0B1220]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path
              d="M3 12h3.5l2.2-5.5 3.6 11 2.7-7.5 1.8 2H21"
              stroke="url(#cs-grad)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="19.5" cy="12" r="1.5" fill="#06B6D4" />
            <defs>
              <linearGradient
                id="cs-grad"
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

      {showText && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-[15px] font-semibold tracking-tight text-[#F8FAFC]">
              CloudSense
            </span>
            <span className="rounded bg-[#3B82F6]/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#38BDF8] border border-[#3B82F6]/30">
              AI
            </span>
          </div>
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
            Industrial Edge
          </p>
        </div>
      )}
    </div>
  );
}
