/** Shared design tokens and constants used by all platforms */

export const colors = {
  primary: "#6366f1",
  primaryDark: "#4f46e5",
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f8fafc",
  textMuted: "#94a3b8",
  border: "#334155",
  success: "#22c55e",
  error: "#ef4444",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  full: 9999,
} as const;

export const typography = {
  fontFamily: {
    sans: "Inter, system-ui, sans-serif",
    mono: "JetBrains Mono, monospace",
  },
  fontSize: {
    sm: 14,
    base: 16,
    lg: 20,
    xl: 28,
  },
} as const;

export const DEFAULT_API_URL = "http://localhost:4000";
