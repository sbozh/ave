/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg:      "#0A0C12",
        surface: "#111520",
        gold:    "#C9A84C",
        amber:   "#E8A838",
        parchment: "#E8E4D8",
        muted:   "#6B6858",
        border:  "#2A2D3A",
      },
      fontFamily: {
        cinzel: ["Cinzel", "serif"],
        body:   ["Inter", "sans-serif"],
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
        "glow-pulse": "glow-pulse 4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
