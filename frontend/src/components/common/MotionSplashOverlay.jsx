import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Shared fullscreen motion-fade overlay for launch and post-login transitions.
 */
export default function MotionSplashOverlay({
  ariaLabel,
  holdMs = 1500,
  fadeMs = 700,
  onFadingStart,
  onComplete,
  children,
}) {
  const [fading, setFading] = useState(false);
  const completedRef = useRef(false);

  const finishOverlay = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete?.();
  }, [onComplete]);

  const startFadeOut = useCallback(() => {
    setFading((prev) => {
      if (prev) return prev;
      onFadingStart?.();
      return true;
    });
  }, [onFadingStart]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      onFadingStart?.();
      finishOverlay();
      return undefined;
    }

    const fadeTimer = setTimeout(startFadeOut, holdMs);
    const doneTimer = setTimeout(finishOverlay, holdMs + fadeMs);

    function handleKeySkip(event) {
      if (
        event.key === "Escape" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        startFadeOut();
      }
    }

    window.addEventListener("keydown", handleKeySkip);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
      window.removeEventListener("keydown", handleKeySkip);
    };
  }, [holdMs, fadeMs, startFadeOut, finishOverlay, onFadingStart]);

  useEffect(() => {
    if (!fading) return undefined;
    const timer = setTimeout(finishOverlay, fadeMs);
    return () => clearTimeout(timer);
  }, [fading, fadeMs, finishOverlay]);

  return (
    <div
      role="status"
      aria-label={ariaLabel}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#080D18] industrial-grid-bg overflow-hidden transition-all duration-700 ease-out ${
        fading
          ? "opacity-0 scale-[1.015] pointer-events-none"
          : "opacity-100 scale-100"
      }`}
    >
      <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-96 w-96 rounded-full bg-[#3B82F6]/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-72 w-72 rounded-full bg-[#06B6D4]/12 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center text-center px-6">
        {children}
      </div>

      <button
        type="button"
        onClick={startFadeOut}
        className="absolute bottom-7 right-7 z-10 rounded-lg border border-slate-800 bg-[#0D1422]/80 px-3 py-1.5 text-[11px] font-medium text-slate-400 hover:border-slate-700 hover:text-slate-200 transition-colors"
      >
        Skip
      </button>
    </div>
  );
}
