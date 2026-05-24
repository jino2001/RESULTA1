/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  darkMode: ["class", '[data-theme="dark"]'], // enable dark variants via [data-theme="dark"]
  theme: {
    extend: {
      colors: {
        /* Semantic colors using CSS variables.
           Use as: bg-card, text-foreground, border-border, etc. */
        background:        "rgb(var(--background) / <alpha-value>)",
        surface:           "rgb(var(--surface) / <alpha-value>)",
        card:              "rgb(var(--card) / <alpha-value>)",
        input:             "rgb(var(--input) / <alpha-value>)",

        border:            "rgb(var(--border) / <alpha-value>)",
        "border-strong":   "rgb(var(--border-strong) / <alpha-value>)",

        foreground:        "rgb(var(--foreground) / <alpha-value>)",
        "muted-foreground":"rgb(var(--muted-foreground) / <alpha-value>)",
        subtle:            "rgb(var(--subtle) / <alpha-value>)",

        primary: {
          DEFAULT:         "rgb(var(--primary) / <alpha-value>)",
          hover:           "rgb(var(--primary-hover) / <alpha-value>)",
          foreground:      "rgb(var(--primary-foreground) / <alpha-value>)",
        },

        success:           "rgb(var(--success) / <alpha-value>)",
        warning:           "rgb(var(--warning) / <alpha-value>)",
        danger:            "rgb(var(--danger) / <alpha-value>)",
        info:              "rgb(var(--info) / <alpha-value>)",

        /* Avatar palette */
        "avatar-purple": {
          bg:   "rgb(var(--avatar-purple-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-purple-text) / <alpha-value>)",
        },
        "avatar-blue": {
          bg:   "rgb(var(--avatar-blue-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-blue-text) / <alpha-value>)",
        },
        "avatar-green": {
          bg:   "rgb(var(--avatar-green-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-green-text) / <alpha-value>)",
        },
        "avatar-orange": {
          bg:   "rgb(var(--avatar-orange-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-orange-text) / <alpha-value>)",
        },
        "avatar-pink": {
          bg:   "rgb(var(--avatar-pink-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-pink-text) / <alpha-value>)",
        },
        "avatar-cyan": {
          bg:   "rgb(var(--avatar-cyan-bg) / <alpha-value>)",
          text: "rgb(var(--avatar-cyan-text) / <alpha-value>)",
        },

        /* Legacy aliases — keep old names working during migration */
        muted:     "rgb(var(--muted-foreground) / <alpha-value>)",
        "neon-blue": "rgb(var(--primary) / <alpha-value>)", // backward compat
        "brand-soft": "rgb(var(--primary-hover) / <alpha-value>)",
        glow: "rgb(var(--primary) / <alpha-value>)",
      },
      backgroundImage: {
        "gradient-surface":
          "linear-gradient(135deg, rgb(var(--card) / 0.98), rgb(var(--surface) / 0.92))",
      },
      boxShadow: {
        smooth: "0 18px 45px -28px rgb(var(--shadow-color) / 0.32)",
        glow: "0 0 28px rgb(var(--primary) / 0.22)",
      },
      backdropBlur: {
        glass: "16px",
      },
    },
  },
  plugins: [],
};
