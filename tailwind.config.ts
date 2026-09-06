import type { Config } from "tailwindcss";

/**
 * Design tokens are CSS variables (see src/app/globals.css) so a portal's accent
 * can be swapped at runtime while preserving accessible contrast (FE-P0-01, D-accent).
 */
const config: Config = {
  // `.dark` on <html>, set before first paint by the theme script in layout.tsx.
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: { "2xl": "1280px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        // Portal accent — driven by --accent-* which a portal theme overrides.
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        // Vivid brand fill. Distinct from --primary, which is darkened in light
        // mode so text and icons on white clear AA.
        brand: { DEFAULT: "hsl(var(--brand))", foreground: "hsl(var(--brand-foreground))" },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
          soft: "hsl(var(--primary-soft))",
        },
        // Signature multi-color marks
        g: {
          blue: "hsl(var(--g-blue))",
          red: "hsl(var(--g-red))",
          yellow: "hsl(var(--g-yellow))",
          green: "hsl(var(--g-green))",
        },
        // Status colors (always paired with icon + text in <StatusPill>, never color alone).
        success: { DEFAULT: "hsl(var(--success))", foreground: "hsl(var(--success-foreground))" },
        warning: { DEFAULT: "hsl(var(--warning))", foreground: "hsl(var(--warning-foreground))" },
        danger: { DEFAULT: "hsl(var(--danger))", foreground: "hsl(var(--danger-foreground))" },
        info: { DEFAULT: "hsl(var(--info))", foreground: "hsl(var(--info-foreground))" },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 4px)",
        sm: "calc(var(--radius) - 8px)",
      },
      boxShadow: {
        elev1: "var(--elev-1)",
        elev2: "var(--elev-2)",
      },
      keyframes: {
        "xp-pop": {
          "0%": { transform: "scale(0.8)", opacity: "0" },
          "60%": { transform: "scale(1.1)", opacity: "1" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        "fade-up": {
          "0%": { transform: "translateY(6px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "pop-in": {
          "0%": { transform: "scale(0.9)", opacity: "0" },
          "100%": { transform: "scale(1)", opacity: "1" },
        },
        // Live-class Join button: a slow breath, not a strobe. Fast flashing is
        // both a distraction and an accessibility hazard.
        "pulse-slow": {
          "0%, 100%": { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(255,255,255,0.55)" },
          "50%": { transform: "scale(1.015)", boxShadow: "0 0 0 10px rgba(255,255,255,0)" },
        },
      },
      animation: {
        "xp-pop": "xp-pop 300ms ease-out",
        "fade-up": "fade-up 250ms ease-out",
        "pop-in": "pop-in 200ms ease-out",
        "pulse-slow": "pulse-slow 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
