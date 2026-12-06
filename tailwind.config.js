/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      colors: {
        brand: {
          DEFAULT: "var(--theme-primary)",
          container: "var(--theme-primary-container)",
          accent: "var(--theme-accent)",
        },
        warning: {
          DEFAULT: "#B45309",
          container: "#FEF3C7",
          ink: "#78350F",
        },
      },
    },
  },
  plugins: [],
};
