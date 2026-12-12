import { Bell, Building2, ClipboardCheck, Inbox, MessageSquareText } from "lucide-react";

export type AppTab = "board" | "guest-requests" | "review-queue";

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  reviewQueueCount: number;
}

export function Header({ activeTab, onSelectTab, reviewQueueCount }: HeaderProps) {
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const navItems: Array<{ id: AppTab; label: string; icon: typeof ClipboardCheck; badge?: number }> = [
    { id: "board", label: "Housekeeping Board", icon: ClipboardCheck },
    { id: "guest-requests", label: "Guest Requests", icon: MessageSquareText },
    {
      id: "review-queue",
      label: "Review Queue",
      icon: Inbox,
      badge: reviewQueueCount > 0 ? reviewQueueCount : undefined,
    },
  ];

  return (
    <header className="border-b border-[#E5E7EB] bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-[#111827]">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-baseline gap-2.5">
                <h1 className="font-serif text-2xl tracking-tight text-[#111827]">
                  Butler Housekeeping
                </h1>
                <span className="hidden text-xs font-medium text-[#4B5563] sm:inline">
                  · The Grand Hotel
                </span>
              </div>
              <p className="text-xs text-[#4B5563]">
                <span className="sm:hidden">The Grand Hotel · </span>
                {todayFormatted}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => onSelectTab("review-queue")}
              aria-label={`Open review queue (${reviewQueueCount} pending)`}
              className="relative inline-flex h-9 items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
            >
              <Bell className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
              <span className="hidden sm:inline">Alerts</span>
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
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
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
