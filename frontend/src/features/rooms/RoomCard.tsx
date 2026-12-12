import { Clock, ListChecks, UserCheck, User } from "lucide-react";
import type { RoomSummary } from "../../types/housekeeping";
import { ROOM_STATUS_META, formatShortDateTime } from "../../utils/formatters";

interface RoomCardProps {
  room: RoomSummary;
  onSelect: (roomNumber: string) => void;
}

export function RoomCard({ room, onSelect }: RoomCardProps) {
  const statusMeta = ROOM_STATUS_META[room.status];

  return (
    <button
      type="button"
      onClick={() => onSelect(room.room_number)}
      className="group w-full rounded-lg border border-[#E5E7EB] bg-white p-4 text-left transition-colors hover:border-gray-300 hover:bg-gray-50/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#111827]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-serif text-xl leading-none text-[#111827]">
              Room {room.room_number}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4B5563]">{room.room_type}</p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
          {statusMeta.label}
        </span>
      </div>

      <div className="mt-3.5 space-y-1.5 border-t border-[#E5E7EB] pt-3 text-xs text-[#4B5563]">
        {room.status === "occupied" && room.guest_name && (
          <div className="flex items-center gap-2 text-[#111827]">
            <User className="h-3.5 w-3.5 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span className="truncate font-medium">{room.guest_name}</span>
          </div>
        )}

        {room.assigned_cleaner && (
          <div className="flex items-center gap-2">
            <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span className="truncate">
              Cleaner: <strong className="font-medium text-[#111827]">{room.assigned_cleaner.name}</strong>
            </span>
          </div>
        )}

        {room.expected_checkout_at && (
          <div className="flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#4B5563]" aria-hidden="true" />
            <span>
              {room.status === "occupied"
                ? `Checkout: ${formatShortDateTime(room.expected_checkout_at)}`
                : room.status === "ready"
                  ? `Next arrival: ${formatShortDateTime(room.expected_checkout_at)}`
                  : `Checked out: ${formatShortDateTime(room.expected_checkout_at)}`}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between pt-0.5">
          <span className="inline-flex items-center gap-1.5">
            <ListChecks className="h-3.5 w-3.5 text-[#4B5563]" aria-hidden="true" />
            <span>
              {room.pending_task_count === 0
                ? "No pending tasks"
                : `${room.pending_task_count} pending ${room.pending_task_count === 1 ? "task" : "tasks"}`}
            </span>
          </span>
          <span className="text-[11px] font-medium text-[#4B5563] opacity-80 group-hover:text-[#111827]">
            Open →
          </span>
        </div>
      </div>
    </button>
  );
}
