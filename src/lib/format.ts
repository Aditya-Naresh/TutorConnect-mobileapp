import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime.js";
import type { Category, Role, SessionStatus } from "./types";

dayjs.extend(relativeTime);

export { dayjs };

export const fmtDate = (d?: string | null) => (d ? dayjs(d).format("D MMM YYYY") : "—");
export const fmtDateTime = (d?: string | null) => (d ? dayjs(d).format("ddd D MMM, h:mm A") : "—");
export const fmtTime = (d?: string | null) => (d ? dayjs(d).format("h:mm A") : "—");
export const fromNow = (d?: string | null) => (d ? dayjs(d).fromNow() : "—");

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const fmtMoney = (v?: string | number | null) => (v === null || v === undefined || v === "" ? "—" : inr.format(Number(v)));

export const fmtPct = (v?: number | string | null) => (v === null || v === undefined ? "—" : `${Math.round(Number(v) * 10) / 10}%`);

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  SALES: "Sales",
  TUTOR: "Tutor",
  COORDINATOR: "Coordinator",
  STUDENT: "Student",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  EXCELLENT: "Excellent",
  GOOD: "Good",
  AVERAGE: "Average",
  NEEDS_ATTENTION: "Needs attention",
  NOT_ASSESSED: "Not assessed",
};

export const CATEGORY_HINT: Record<Category, string> = {
  EXCELLENT: "85% and above",
  GOOD: "70 – 84%",
  AVERAGE: "50 – 69%",
  NEEDS_ATTENTION: "Below 50%",
  NOT_ASSESSED: "No tests or exams yet",
};

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
  SCHEDULED: "Scheduled",
  ONGOING: "Live now",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const PAYMENT_MODE_LABEL: Record<string, string> = {
  CASH: "Cash",
  UPI: "UPI",
  CARD: "Card",
  BANK_TRANSFER: "Bank transfer",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

export const initials = (name?: string) =>
  (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

/** "YYYY-MM-DD" for a Date, in local time. */
export const toISODate = (d: Date) => dayjs(d).format("YYYY-MM-DD");
