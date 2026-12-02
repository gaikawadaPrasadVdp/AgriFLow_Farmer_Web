import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        canvas: "#F3F6EC",
        meadow: "#E9F0DD",
        forest: {
          DEFAULT: "#15302A",
          soft: "#1F4438",
          deep: "#12382D",
        },
        canopy: {
          DEFAULT: "#2E7D5B",
          deep: "#1F5C42",
          light: "#7BC79A",
        },
        amberwarm: {
          DEFAULT: "#E39A3B",
          soft: "#F6E2BE",
        },
        clay: {
          DEFAULT: "#B4794C",
          soft: "#F1E1D0",
          alert: "#D9704C",
        },
        botanical: {
          line: "#E1E8D8",
          ink: "#1C2A21",
          muted: "#657268",
          faint: "#8B9689",
        },
        brand: {
          50: "#F3F6EC",
          100: "#E9F0DD",
          200: "#D5E5CD",
          300: "#7BC79A",
          400: "#4EA47B",
          500: "#2E7D5B",
          600: "#1F5C42",
          700: "#1F4438",
          800: "#1B4D3E",
          900: "#15302A",
          950: "#0E221D",
        },
        harvest: {
          50: "#FDF8EE",
          100: "#F6E2BE",
          200: "#F0CE93",
          300: "#EBB864",
          400: "#E39A3B",
          500: "#D48423",
          600: "#B4794C",
          700: "#925C36",
          800: "#734628",
          900: "#54321C",
        },
        earth: {
          50: "#F9F4EF",
          100: "#F1E1D0",
          200: "#E6CBB0",
          300: "#D5AD89",
          400: "#B4794C",
          500: "#9A623A",
          600: "#7E4E2E",
          700: "#633D25",
          800: "#4B2E1C",
          900: "#342014",
        },
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
      spacing: {
        18: "4.5rem",
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgba(21, 48, 42, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
