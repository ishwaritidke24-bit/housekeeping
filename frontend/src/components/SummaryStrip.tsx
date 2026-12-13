import type { BoardSummary, RoomStatus } from "../types/housekeeping";

interface SummaryStripProps {
  summary: BoardSummary | null;
  loading: boolean;
  activeStatusFilter: RoomStatus | "all";
  onSelectStatusFilter: (status: RoomStatus | "all") => void;
  onOpenPendingTasks: () => void;
}

export function SummaryStrip({
  summary,
  loading,
  activeStatusFilter,
  onSelectStatusFilter,
  onOpenPendingTasks,
}: SummaryStripProps) {
  const roomCards: Array<{
    filter: RoomStatus | "all";
    label: string;
    hint: string;
    value: number;
    tone: string;
  }> = [
    {
      filter: "all",
      label: "Total Rooms",
      hint: "Show all",
      value: summary?.total_rooms ?? 0,
      tone: "text-[#111827]",
    },
    {
      filter: "occupied",
      label: "Occupied",
      hint: "Filter",
      value: summary?.occupied_rooms ?? 0,
      tone: "text-sky-800",
    },
    {
      filter: "dirty",
      label: "Dirty",
      hint: "Filter",
      value: summary?.dirty_rooms ?? 0,
      tone: "text-amber-800",
    },
    {
      filter: "ready",
      label: "Ready",
      hint: "Filter",
      value: summary?.ready_rooms ?? 0,
      tone: "text-emerald-800",
    },
  ];

  return (
    <section
      aria-label="Housekeeping summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-5"
    >
      {roomCards.map((item) => {
        const isSelected = activeStatusFilter === item.filter && item.filter !== "all";
        return (
          <button
            key={item.label}
            type="button"
            onClick={() =>
              onSelectStatusFilter(
                activeStatusFilter === item.filter && item.filter !== "all" ? "all" : item.filter,
              )
            }
            className={`rounded-lg border px-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] ${
              isSelected
                ? "border-[#111827] bg-white ring-1 ring-[#111827]"
                : "border-[#E5E7EB] bg-white hover:border-gray-300 hover:bg-gray-50/60"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-[#4B5563]">{item.label}</p>
              <span className="text-xs text-[#4B5563]">{isSelected ? "Active" : item.hint}</span>
            </div>
            {loading && !summary ? (
              <div className="mt-1.5 h-7 w-12 animate-pulse rounded bg-gray-100" />
            ) : (
              <p className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${item.tone}`}>
                {item.value}
              </p>
            )}
          </button>
        );
      })}

      <button
        type="button"
        onClick={onOpenPendingTasks}
        className="col-span-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-3.5 text-left transition-colors hover:border-gray-300 hover:bg-gray-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827] sm:col-span-1"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-[#4B5563]">Pending Tasks</p>
          <span className="text-xs font-medium text-[#111827]">View all →</span>
        </div>
        {loading && !summary ? (
          <div className="mt-1.5 h-7 w-12 animate-pulse rounded bg-gray-100" />
        ) : (
          <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums text-[#111827]">
            {summary?.pending_tasks ?? 0}
          </p>
        )}
      </button>
    </section>
  );
}
