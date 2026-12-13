/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#080D18",
        sidebar: "#0D1422",
        surface: "#111C2D",
        "surface-elevated": "#162338",
        border: {
          subtle: "rgba(148, 163, 184, 0.12)",
          strong: "rgba(148, 163, 184, 0.22)",
        },
        brand: {
          primary: "#3B82F6",
          accent: "#06B6D4",
        },
        status: {
          success: "#22C55E",
          warning: "#F59E0B",
          danger: "#EF4444",
        },
        ink: {
          primary: "#F8FAFC",
          secondary: "#94A3B8",
          muted: "#64748B",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgba(2, 6, 23, 0.5), 0 0 0 1px rgba(148, 163, 184, 0.1)",
        panel: "0 12px 32px rgba(2, 6, 23, 0.55), 0 0 0 1px rgba(148, 163, 184, 0.14)",
      },
    },
  },
  plugins: [],
};
