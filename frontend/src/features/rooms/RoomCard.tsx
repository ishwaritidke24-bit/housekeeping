import { Clock, ListChecks, UserCheck, User } from "lucide-react";
import type { RoomStatus, RoomSummary } from "../../types/housekeeping";
import { ROOM_STATUS_META, formatShortDateTime, isTodayIso } from "../../utils/formatters";

interface RoomCardProps {
  room: RoomSummary;
  onSelect: (roomNumber: string) => void;
}

const LEFT_ACCENT: Record<RoomStatus, string> = {
  occupied: "border-l-4 border-l-sky-600",
  dirty: "border-l-4 border-l-amber-500",
  ready: "border-l-4 border-l-emerald-600",
};

const ACTION_HINT: Record<RoomStatus, string> = {
  occupied: "Check out guest →",
  dirty: "Assign cleaner / Finish →",
  ready: "View details →",
};

export function RoomCard({ room, onSelect }: RoomCardProps) {
  const statusMeta = ROOM_STATUS_META[room.status];
  const needsCleaner = room.status === "dirty" && !room.assigned_cleaner;
  const arrivingToday = room.status === "ready" && isTodayIso(room.expected_checkout_at);

  return (
    <button
      type="button"
      onClick={() => onSelect(room.room_number)}
      className={`group w-full rounded-lg border border-[#E5E7EB] ${LEFT_ACCENT[room.status]} bg-white p-4 text-left transition-colors hover:border-gray-400 hover:bg-gray-50/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-serif text-2xl leading-none text-[#111827]">
              Room {room.room_number}
            </span>
            {arrivingToday && (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                Arriving Today
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#4B5563]">{room.room_type}</p>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
        >
          <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
          {statusMeta.label}
        </span>
      </div>

      <div className="mt-3.5 space-y-1.5 border-t border-[#E5E7EB] pt-3 text-sm text-[#4B5563]">
        {room.status === "occupied" && room.guest_name && (
          <div className="flex items-center gap-2 text-[#111827]">
            <User className="h-4 w-4 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span className="truncate">
              Guest: <strong className="font-medium">{room.guest_name}</strong>
            </span>
          </div>
        )}

        {room.assigned_cleaner ? (
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span className="truncate">
              Cleaner:{" "}
              <strong className="font-medium text-[#111827]">{room.assigned_cleaner.name}</strong>
            </span>
          </div>
        ) : needsCleaner ? (
          <div className="flex items-center gap-2 text-amber-800">
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-medium">Needs cleaner assigned</span>
          </div>
        ) : null}

        {room.expected_checkout_at && (
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span>
              {room.status === "occupied"
                ? `Checkout: ${formatShortDateTime(room.expected_checkout_at)}`
                : room.status === "ready"
                  ? `Next arrival: ${formatShortDateTime(room.expected_checkout_at)}`
                  : `Checked out: ${formatShortDateTime(room.expected_checkout_at)}`}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <ListChecks className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <span>
              {room.pending_task_count === 0
                ? "No tasks waiting"
                : `${room.pending_task_count} ${room.pending_task_count === 1 ? "task" : "tasks"} waiting`}
            </span>
          </span>
          <span className="text-xs font-semibold text-[#111827] opacity-85 group-hover:opacity-100">
            {ACTION_HINT[room.status]}
          </span>
        </div>
      </div>
    </button>
  );
}
