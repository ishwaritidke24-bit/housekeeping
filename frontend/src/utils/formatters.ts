import type { GuestRequestStatus, RoomStatus, TaskPriority, TaskStatus, TaskType } from "../types/housekeeping";

export const ROOM_STATUS_META: Record<
  RoomStatus,
  { label: string; badgeClass: string; dotClass: string; columnAccent: string }
> = {
  occupied: {
    label: "Occupied",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-600",
    columnAccent: "border-t-2 border-t-sky-600/70",
  },
  dirty: {
    label: "Dirty",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-600",
    columnAccent: "border-t-2 border-t-amber-600/70",
  },
  ready: {
    label: "Ready",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
    columnAccent: "border-t-2 border-t-emerald-600/70",
  },
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  room_cleaning: "Room Cleaning",
  guest_request: "Guest Request",
  maintenance: "Maintenance",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  completed: "Completed",
  needs_review: "Needs Review",
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export const REQUEST_STATUS_META: Record<
  GuestRequestStatus,
  { label: string; badgeClass: string }
> = {
  pending: {
    label: "Pending",
    badgeClass: "bg-gray-100 text-gray-700 border-gray-200",
  },
  processed: {
    label: "Processed",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  needs_review: {
    label: "Needs Review",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  failed: {
    label: "AI Unavailable",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  resolved: {
    label: "Resolved",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
};

export function isTodayIso(iso: string | null): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  const sameCalendarDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const diffMs = date.getTime() - now.getTime();
  const withinNext24Hours = diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000;
  return sameCalendarDay || withinNext24Hours;
}

export function formatShortDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTimeAgo(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.round(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.round(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.round(diffHrs / 24);
  return `${diffDays}d ago`;
}
