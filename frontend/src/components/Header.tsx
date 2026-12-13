import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  Building2,
  Calendar,
  ChevronDown,
  ClipboardCheck,
  Inbox,
  MessageSquareText,
  RefreshCw,
} from "lucide-react";
import type { BoardSummary, RoomStatus } from "../types/housekeeping";

export type AppTab = "board" | "guest-requests" | "review-queue" | "booking-sync";

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onGoHome: () => void;
  onFilterStatus: (status: RoomStatus | "all") => void;
  onOpenPendingTasks: () => void;
  onRefresh: () => void;
  summary: BoardSummary | null;
  reviewQueueCount: number;
}

export function Header({
  activeTab,
  onSelectTab,
  onGoHome,
  onFilterStatus,
  onOpenPendingTasks,
  onRefresh,
  summary,
  reviewQueueCount,
}: HeaderProps) {
  const [shiftPopoverOpen, setShiftPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const now = new Date();
  const todayFormatted = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeFormatted = now.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });

  useEffect(() => {
    if (!shiftPopoverOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShiftPopoverOpen(false);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setShiftPopoverOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [shiftPopoverOpen]);

  const navItems: Array<{ id: AppTab; label: string; icon: typeof ClipboardCheck; badge?: number }> = [
    { id: "board", label: "Housekeeping Board", icon: ClipboardCheck },
    { id: "guest-requests", label: "Guest Requests", icon: MessageSquareText },
    {
      id: "review-queue",
      label: "Review Queue",
      icon: Inbox,
      badge: reviewQueueCount > 0 ? reviewQueueCount : undefined,
    },
    { id: "booking-sync", label: "Booking Sync", icon: ArrowLeftRight },
  ];

  return (
    <header className="border-b border-[#E5E7EB] bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="relative flex items-center gap-3" ref={popoverRef}>
            <button
              type="button"
              onClick={onGoHome}
              title="Return to Housekeeping Board"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-[#111827] transition-colors hover:border-gray-300 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
            >
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </button>

            <div>
              <button
                type="button"
                onClick={onGoHome}
                className="group flex flex-wrap items-baseline gap-x-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] rounded"
              >
                <h1 className="font-serif text-2xl sm:text-[28px] tracking-tight text-[#111827] group-hover:underline">
                  Butler Housekeeping
                </h1>
                <span className="hidden text-sm font-medium text-[#4B5563] sm:inline">
                  · The Grand Hotel
                </span>
              </button>

              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="text-sm text-[#4B5563] sm:hidden">The Grand Hotel ·</span>
                <button
                  type="button"
                  onClick={() => setShiftPopoverOpen((prev) => !prev)}
                  aria-expanded={shiftPopoverOpen}
                  aria-haspopup="dialog"
                  className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 -ml-1.5 text-sm text-[#4B5563] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{todayFormatted}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      shiftPopoverOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>

            {shiftPopoverOpen && (
              <div
                role="dialog"
                aria-label="Today's Shift Snapshot"
                className="absolute left-0 top-full z-30 mt-2 w-72 rounded-lg border border-[#E5E7EB] bg-white p-4 shadow-sm sm:w-80"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-3">
                  <div>
                    <p className="font-serif text-lg text-[#111827]">The Grand Hotel</p>
                    <p className="text-xs text-[#4B5563]">
                      {todayFormatted} · Updated {timeFormatted}
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                    Active Shift
                  </span>
                </div>

                {summary && (
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded bg-[#F9FAFB] px-2.5 py-2">
                      <dt className="text-[#4B5563]">Needs Cleaning</dt>
                      <dd className="mt-0.5 text-base font-semibold text-amber-800">
                        {summary.dirty_rooms} rooms
                      </dd>
                    </div>
                    <div className="rounded bg-[#F9FAFB] px-2.5 py-2">
                      <dt className="text-[#4B5563]">Ready for Guests</dt>
                      <dd className="mt-0.5 text-base font-semibold text-emerald-800">
                        {summary.ready_rooms} rooms
                      </dd>
                    </div>
                  </dl>
                )}

                <div className="mt-3 space-y-1.5 border-t border-[#E5E7EB] pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      onFilterStatus("dirty");
                      setShiftPopoverOpen(false);
                    }}
                    className="w-full rounded-md px-2.5 py-1.5 text-left text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
                  >
                    Show rooms needing cleaning →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenPendingTasks();
                      setShiftPopoverOpen(false);
                    }}
                    className="w-full rounded-md px-2.5 py-1.5 text-left text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
                  >
                    Open all pending tasks →
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRefresh();
                      setShiftPopoverOpen(false);
                    }}
                    className="inline-flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Refresh live status
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => onSelectTab("review-queue")}
              aria-label={`Open review queue (${reviewQueueCount} pending)`}
              className="relative inline-flex h-10 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
            >
              <Bell className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
              <span className="hidden sm:inline">Review Alerts</span>
              {reviewQueueCount > 0 ? (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-semibold text-amber-800">
                  {reviewQueueCount}
                </span>
              ) : (
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
              )}
            </button>

            <div className="flex items-center gap-2.5 border-l border-[#E5E7EB] pl-3 sm:pl-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#111827] text-xs font-semibold text-white">
                EV
              </div>
              <div className="hidden text-left sm:block">
                <p className="text-xs font-semibold text-[#111827]">Elena Vance</p>
                <p className="text-[11px] text-[#4B5563]">Shift Supervisor</p>
              </div>
            </div>
          </div>
        </div>

        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Primary sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 text-[15px] font-medium transition-colors ${
                  isActive
                    ? "border-[#111827] text-[#111827]"
                    : "border-transparent text-[#4B5563] hover:border-gray-300 hover:text-[#111827]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
