import type { BoardSummary } from "../types/housekeeping";

interface SummaryStripProps {
  summary: BoardSummary | null;
  loading: boolean;
}

export function SummaryStrip({ summary, loading }: SummaryStripProps) {
  const items = [
    { label: "Total Rooms", value: summary?.total_rooms ?? 0, tone: "text-[#111827]" },
    { label: "Occupied", value: summary?.occupied_rooms ?? 0, tone: "text-sky-800" },
    { label: "Dirty", value: summary?.dirty_rooms ?? 0, tone: "text-amber-800" },
    { label: "Ready", value: summary?.ready_rooms ?? 0, tone: "text-emerald-800" },
    { label: "Pending Tasks", value: summary?.pending_tasks ?? 0, tone: "text-[#111827]" },
  ];

  return (
    <section
      aria-label="Housekeeping summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-5"
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3"
        >
          <p className="text-xs font-medium text-[#4B5563]">{item.label}</p>
          {loading && !summary ? (
            <div className="mt-1.5 h-6 w-10 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className={`mt-1 text-2xl font-semibold tracking-tight ${item.tone}`}>
              {item.value}
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
