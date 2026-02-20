/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: "var(--color-primary-50, #EFF6FF)",
          100: "var(--color-primary-100, #DBEAFE)",
          200: "var(--color-primary-200, #BFDBFE)",
          300: "var(--color-primary-300, #93C5FD)",
          400: "var(--color-primary-400, #60A5FA)",
          500: "var(--color-primary-500, #3B82F6)",
          600: "var(--color-primary-600, #2563EB)",
          700: "var(--color-primary-700, #1D4ED8)",
          800: "var(--color-primary-800, #1E40AF)",
          900: "var(--color-primary-900, #1E3A5F)",
          DEFAULT: "var(--color-primary, #1E40AF)",
        },
        secondary: {
          DEFAULT: "var(--color-secondary, #1E3A5F)",
        },
        success: { DEFAULT: "#16A34A", light: "#DCFCE7" },
        warning: { DEFAULT: "#CA8A04", light: "#FEF9C3" },
        danger: { DEFAULT: "#DC2626", light: "#FEE2E2" },
        info: { DEFAULT: "#0EA5E9", light: "#E0F2FE" },
        dark: {
          bg: "#0F172A",
          card: "#1E293B",
          border: "#334155",
          hover: "#283548",
          input: "#1E293B",
          surface: "#162032",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
}