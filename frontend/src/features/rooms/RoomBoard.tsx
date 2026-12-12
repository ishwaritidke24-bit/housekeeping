import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import type { RoomStatus, RoomSummary } from "../../types/housekeeping";
import { ROOM_STATUS_META } from "../../utils/formatters";
import { RoomCard } from "./RoomCard";

interface RoomBoardProps {
  rooms: RoomSummary[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectRoom: (roomNumber: string) => void;
}

const STATUS_COLUMNS: Array<{ status: RoomStatus; emptyMessage: string }> = [
  { status: "occupied", emptyMessage: "No occupied rooms right now." },
  { status: "dirty", emptyMessage: "All rooms are clean — no turnover pending." },
  { status: "ready", emptyMessage: "No rooms marked ready yet." },
];

export function RoomBoard({ rooms, loading, error, onRetry, onSelectRoom }: RoomBoardProps) {
  const [mobileFilter, setMobileFilter] = useState<RoomStatus | "all">("all");

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-white p-6 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-rose-600" aria-hidden="true" />
        <h2 className="mt-2 font-serif text-xl text-[#111827]">Unable to load housekeeping board</h2>
        <p className="mt-1 text-sm text-[#4B5563]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  if (loading && rooms.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3" aria-busy="true">
        {STATUS_COLUMNS.map((col) => (
          <div
            key={col.status}
            className="rounded-lg border border-[#E5E7EB] bg-white p-4"
          >
            <div className="h-5 w-28 animate-pulse rounded bg-gray-100" />
            <div className="mt-4 space-y-3">
              <div className="h-28 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-28 animate-pulse rounded-lg bg-gray-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const roomsByStatus: Record<RoomStatus, RoomSummary[]> = {
    occupied: rooms.filter((r) => r.status === "occupied"),
    dirty: rooms.filter((r) => r.status === "dirty"),
    ready: rooms.filter((r) => r.status === "ready"),
  };

  const visibleColumns =
    mobileFilter === "all"
      ? STATUS_COLUMNS
      : STATUS_COLUMNS.filter((col) => col.status === mobileFilter);

  return (
    <div className="space-y-4">
      {/* Mobile status filter tabs to avoid horizontal scrolling */}
      <div className="flex flex-wrap gap-2 lg:hidden" role="tablist" aria-label="Filter rooms by status">
        <button
          type="button"
          onClick={() => setMobileFilter("all")}
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
            mobileFilter === "all"
              ? "border-[#111827] bg-[#111827] text-white"
              : "border-[#E5E7EB] bg-white text-[#4B5563]"
          }`}
        >
          All ({rooms.length})
        </button>
        {STATUS_COLUMNS.map((col) => {
          const meta = ROOM_STATUS_META[col.status];
          const count = roomsByStatus[col.status].length;
          return (
            <button
              key={col.status}
              type="button"
              onClick={() => setMobileFilter(col.status)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                mobileFilter === col.status
                  ? "border-[#111827] bg-[#111827] text-white"
                  : "border-[#E5E7EB] bg-white text-[#4B5563]"
              }`}
            >
              {meta.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Desktop: 3 balanced columns; Mobile: stacked sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {visibleColumns.map((col) => {
          const meta = ROOM_STATUS_META[col.status];
          const groupRooms = roomsByStatus[col.status];
          return (
            <section
              key={col.status}
              aria-label={`${meta.label} rooms`}
              className={`rounded-lg border border-[#E5E7EB] bg-white p-4 ${meta.columnAccent}`}
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  <h2 className="font-serif text-xl text-[#111827]">{meta.label}</h2>
                </div>
                <span className="rounded-full bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-medium text-[#4B5563] border border-[#E5E7EB]">
                  {groupRooms.length}
                </span>
              </div>

              {groupRooms.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5E7EB] px-4 py-8 text-center text-sm text-[#4B5563]">
                  {col.emptyMessage}
                </div>
              ) : (
                <div className="space-y-3">
                  {groupRooms.map((room) => (
                    <RoomCard key={room.id} room={room} onSelect={onSelectRoom} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
