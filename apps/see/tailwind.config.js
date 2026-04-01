/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg:        "var(--bg)",
        surface:   "var(--surface)",
        gold:      "var(--gold)",
        amber:     "var(--amber)",
        parchment: "var(--parchment)",
        muted:     "var(--muted)",
        border:    "var(--border)",
      },
      fontFamily: {
        cinzel:  ["Cinzel", "serif"],
        fell:    ["IM Fell English", "serif"],
        body:    ["Inter", "sans-serif"],
        mono:    ["JetBrains Mono", "monospace"],
      },
      keyframes: {
        "fade-up": {
          "0%":   { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "glow-pulse": {
          "0%, 100%": { opacity: "0.06" },
          "50%":      { opacity: "0.12" },
        },
      },
      animation: {
        "fade-up":    "fade-up 0.5s ease forwards",
        "glow-pulse": "glow-pulse 5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
