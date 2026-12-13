import { useState } from "react";
import { AlertTriangle, ArrowUpDown, Columns3, LayoutGrid, RefreshCw, Search, X } from "lucide-react";
import type { RoomStatus, RoomSummary } from "../../types/housekeeping";
import { ROOM_STATUS_META, isTodayIso } from "../../utils/formatters";
import { RoomCard } from "./RoomCard";

interface RoomBoardProps {
  rooms: RoomSummary[];
  loading: boolean;
  error: string | null;
  statusFilter: RoomStatus | "all";
  searchQuery: string;
  onChangeStatusFilter: (status: RoomStatus | "all") => void;
  onChangeSearchQuery: (query: string) => void;
  onRetry: () => void;
  onSelectRoom: (roomNumber: string) => void;
}

const STATUS_COLUMNS: Array<{
  status: RoomStatus;
  subtitle: string;
  headerBg: string;
  emptyMessage: string;
}> = [
    {
      status: "occupied",
      subtitle: "Guests staying · Click a room to check out",
      headerBg: "bg-sky-50/60",
      emptyMessage: "No occupied rooms match right now.",
    },
    {
      status: "dirty",
      subtitle: "Needs cleaning · Assign cleaner & finish",
      headerBg: "bg-amber-50/60",
      emptyMessage: "All rooms are clean — no turnover pending.",
    },
    {
      status: "ready",
      subtitle: "Clean & inspected · Ready for check-in",
      headerBg: "bg-emerald-50/60",
      emptyMessage: "No rooms marked ready yet.",
    },
  ];

export function RoomBoard({
  rooms,
  loading,
  error,
  statusFilter,
  searchQuery,
  onChangeStatusFilter,
  onChangeSearchQuery,
  onRetry,
  onSelectRoom,
}: RoomBoardProps) {
  const [viewMode, setViewMode] = useState<"grouped" | "numbered">("grouped");
  const [prioritizeArrivals, setPrioritizeArrivals] = useState(true);

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-white p-6 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-rose-600" aria-hidden="true" />
        <h2 className="mt-2 font-serif text-2xl text-[#111827]">Unable to load housekeeping board</h2>
        <p className="mt-1 text-sm text-[#4B5563]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB]"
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
            <div className="h-6 w-28 animate-pulse rounded bg-gray-100" />
            <div className="mt-4 space-y-3">
              <div className="h-32 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-32 animate-pulse rounded-lg bg-gray-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const isArrivingToday = (room: RoomSummary) =>
    room.status === "ready" && isTodayIso(room.expected_checkout_at);

  const sortedRooms = [...rooms].sort((a, b) =>
    a.room_number.localeCompare(b.room_number, undefined, { numeric: true }),
  );

  const displayOrderedRooms = prioritizeArrivals
    ? [...sortedRooms].sort((a, b) => {
      const aArriving = isArrivingToday(a);
      const bArriving = isArrivingToday(b);
      if (aArriving !== bArriving) return aArriving ? -1 : 1;
      if (aArriving && bArriving && a.expected_checkout_at && b.expected_checkout_at) {
        return (
          new Date(a.expected_checkout_at).getTime() -
          new Date(b.expected_checkout_at).getTime()
        );
      }
      return a.room_number.localeCompare(b.room_number, undefined, { numeric: true });
    })
    : sortedRooms;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredRooms = displayOrderedRooms.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (!normalizedQuery) return true;
    return (
      r.room_number.toLowerCase().includes(normalizedQuery) ||
      r.room_type.toLowerCase().includes(normalizedQuery) ||
      (r.guest_name && r.guest_name.toLowerCase().includes(normalizedQuery)) ||
      (r.assigned_cleaner && r.assigned_cleaner.name.toLowerCase().includes(normalizedQuery))
    );
  });

  const roomsByStatus: Record<RoomStatus, RoomSummary[]> = {
    occupied: filteredRooms.filter((r) => r.status === "occupied"),
    dirty: filteredRooms.filter((r) => r.status === "dirty"),
    ready: filteredRooms.filter((r) => r.status === "ready"),
  };

  const visibleColumns =
    statusFilter === "all"
      ? STATUS_COLUMNS
      : STATUS_COLUMNS.filter((col) => col.status === statusFilter);

  return (
    <div className="space-y-4">
      {/* Quick Room Number Jump Bar (101 - 110) */}
      {sortedRooms.length > 0 && (
        <div className="rounded-lg border border-[#E5E7EB] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-[#4B5563] mr-1">Rooms:</span>
              {sortedRooms.map((room) => {
                const meta = ROOM_STATUS_META[room.status];
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSelectRoom(room.room_number)}
                    title={`Open Room ${room.room_number} (${meta.label})`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-sm font-semibold tabular-nums text-[#111827] transition-colors hover:border-gray-400 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
                  >
                    <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                    <span>{room.room_number}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-600" /> Occupied
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-600" /> Dirty
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-600" /> Ready
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Search, View Switcher (By Status vs Room 101-110), and Status Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Search room, guest, or cleaner..."
              aria-label="Search room number, guest, or cleaner"
              className="h-10 w-full rounded-lg border border-[#E5E7EB] bg-white pl-9 pr-9 text-sm text-[#111827] placeholder:text-gray-400 focus:border-[#111827] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#4B5563] hover:text-[#111827]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* View mode toggle: Grouped by Status vs Numbered 101-110 */}
          <div
            className="inline-flex rounded-lg border border-[#E5E7EB] bg-white p-1 self-start"
            role="group"
            aria-label="Board layout"
          >
            <button
              type="button"
              onClick={() => setViewMode("grouped")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${viewMode === "grouped"
                ? "bg-[#111827] text-white"
                : "text-[#4B5563] hover:text-[#111827]"
                }`}
            >
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              By Status
            </button>
            <button
              type="button"
              onClick={() => setViewMode("numbered")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${viewMode === "numbered"
                ? "bg-[#111827] text-white"
                : "text-[#4B5563] hover:text-[#111827]"
                }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              Rooms 101–110
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPrioritizeArrivals((prev) => !prev)}
            aria-pressed={prioritizeArrivals}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors self-start ${prioritizeArrivals
              ? "border-indigo-200 bg-indigo-50 text-indigo-900"
              : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
              }`}
          >
            <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
            Arrivals Today First
          </button>
        </div>

        {/* Status filter pills */}
        <div
          className={`flex flex-wrap gap-2 ${viewMode === "grouped" && statusFilter === "all" ? "lg:hidden" : ""
            }`}
          role="tablist"
          aria-label="Filter rooms by status"
        >
          <button
            type="button"
            onClick={() => onChangeStatusFilter("all")}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${statusFilter === "all"
              ? "border-[#111827] bg-[#111827] text-white"
              : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
              }`}
          >
            All ({sortedRooms.length})
          </button>
          {STATUS_COLUMNS.map((col) => {
            const meta = ROOM_STATUS_META[col.status];
            const count = sortedRooms.filter((r) => r.status === col.status).length;
            return (
              <button
                key={col.status}
                type="button"
                onClick={() => onChangeStatusFilter(col.status)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-medium ${statusFilter === col.status
                  ? "border-[#111827] bg-[#111827] text-white"
                  : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                  }`}
              >
                {meta.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === "numbered" ? (
        filteredRooms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#E5E7EB] bg-white px-6 py-10 text-center text-sm text-[#4B5563]">
            No rooms match your search or filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => (
              <RoomCard key={room.id} room={room} onSelect={onSelectRoom} />
            ))}
          </div>
        )
      ) : (
        <div
          className={`grid grid-cols-1 gap-6 ${visibleColumns.length === 1 ? "lg:grid-cols-1" : "lg:grid-cols-3"
            }`}
        >
          {visibleColumns.map((col) => {
            const meta = ROOM_STATUS_META[col.status];
            const groupRooms = roomsByStatus[col.status];
            return (
              <section
                key={col.status}
                aria-label={`${meta.label} rooms`}
                className={`overflow-hidden rounded-lg border border-[#E5E7EB] bg-white ${meta.columnAccent}`}
              >
                <div className={`border-b border-[#E5E7EB] px-4 py-3.5 sm:px-5 ${col.headerBg}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${meta.dotClass}`} />
                      <h2 className="font-serif text-2xl leading-none text-[#111827]">
                        {meta.label}
                      </h2>
                    </div>
                    <span className="rounded-full border border-[#E5E7EB] bg-white px-3 py-0.5 text-sm font-semibold text-[#111827]">
                      {groupRooms.length}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-[#4B5563]">{col.subtitle}</p>
                </div>

                <div className="p-4 sm:p-5">
                  {groupRooms.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#E5E7EB] px-4 py-8 text-center text-sm text-[#4B5563]">
                      {col.emptyMessage}
                    </div>
                  ) : (
                    <div
                      className={
                        visibleColumns.length === 1
                          ? "grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"
                          : "space-y-3"
                      }
                    >
                      {groupRooms.map((room) => (
                        <RoomCard key={room.id} room={room} onSelect={onSelectRoom} />
                      ))}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
