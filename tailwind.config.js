/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Semantic tokens resolve to CSS variables defined in global.css.
        // Light values live under :root, dark values under .dark:root.
        background: "rgb(var(--c-background) / <alpha-value>)",
        foreground: "rgb(var(--c-foreground) / <alpha-value>)",
        card: "rgb(var(--c-card) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        "muted-foreground": "rgb(var(--c-muted-foreground) / <alpha-value>)",
        border: "rgb(var(--c-border) / <alpha-value>)",
        primary: "rgb(var(--c-primary) / <alpha-value>)",
        "primary-foreground":
          "rgb(var(--c-primary-foreground) / <alpha-value>)",
        destructive: "rgb(var(--c-destructive) / <alpha-value>)",
        success: "rgb(var(--c-success) / <alpha-value>)",
      },
      borderRadius: {
        sm: "6px",
        md: "12px",
        lg: "20px",
        xl: "28px",
      },
    },
  },
  plugins: [],
};
