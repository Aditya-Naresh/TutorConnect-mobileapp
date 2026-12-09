import type { Category, FeeStatus, SessionStatus } from "./types";

export const colors = {
  brand: "#257de0",
  brandDark: "#1b5fb0",
  brandSoft: "#e8f1fc",
  accent: "#f47230",
  bg: "#f5f7fa",
  card: "#ffffff",
  text: "#0f172a",
  muted: "#64748b",
  faint: "#94a3b8",
  border: "#e2e8f0",
  danger: "#dc2626",
  dangerSoft: "#fef2f2",
  success: "#059669",
  successSoft: "#ecfdf5",
  warning: "#d97706",
  warningSoft: "#fffbeb",
  white: "#ffffff",
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, full: 999 };

export type Tone = "gray" | "blue" | "green" | "amber" | "red" | "orange";

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  gray: { bg: "#f1f5f9", fg: "#475569" },
  blue: { bg: colors.brandSoft, fg: colors.brandDark },
  green: { bg: colors.successSoft, fg: "#047857" },
  amber: { bg: colors.warningSoft, fg: "#b45309" },
  red: { bg: colors.dangerSoft, fg: "#b91c1c" },
  orange: { bg: "#fff4ed", fg: "#c2410c" },
};

export const CATEGORY_TONE: Record<Category, Tone> = {
  EXCELLENT: "green",
  GOOD: "blue",
  AVERAGE: "amber",
  NEEDS_ATTENTION: "red",
  NOT_ASSESSED: "gray",
};

export const SESSION_TONE: Record<SessionStatus, Tone> = {
  SCHEDULED: "blue",
  ONGOING: "green",
  COMPLETED: "gray",
  CANCELLED: "red",
};

export const FEE_TONE: Record<FeeStatus, Tone> = { PENDING: "amber", PAID: "green", WAIVED: "gray" };
