import { useState } from "react";
import { ArrowLeftRight, CheckCircle2, Play, Send, ShieldCheck } from "lucide-react";
import type {
  BookingEventPayload,
  BookingEventRecord,
  BookingEventResponse,
  BookingEventStatus,
  BookingEventType,
  RoomSummary,
} from "../../types/housekeeping";
import { formatShortDateTime } from "../../utils/formatters";

interface BookingSyncPanelProps {
  rooms: RoomSummary[];
  events: BookingEventRecord[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  onRetry: () => void;
  onSendEvent: (payload: BookingEventPayload) => Promise<BookingEventResponse | null>;
  onRunSequence: (payloads: BookingEventPayload[]) => Promise<BookingEventResponse[]>;
  onOpenRoom: (roomNumber: string) => void;
}

const EVENT_STATUS_META: Record<
  BookingEventStatus,
  { label: string; badgeClass: string }
> = {
  applied: {
    label: "Updated Room",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  duplicate: {
    label: "Duplicate Blocked",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  ignored_stale: {
    label: "Late Update Ignored",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
};

const EVENT_TYPE_LABEL: Record<string, string> = {
  checkout: "Guest Checked Out",
  checkin: "Guest Checked In",
};

const SAMPLE_SEQUENCE: BookingEventPayload[] = [
  {
    event_id: "e1",
    type: "checkout",
    room: "101",
    occurred_at: "2027-01-10T10:00:00Z",
  },
  {
    event_id: "e1",
    type: "checkout",
    room: "101",
    occurred_at: "2027-01-10T10:00:00Z",
  },
  {
    event_id: "e2",
    type: "checkin",
    room: "102",
    occurred_at: "2027-01-10T14:00:00Z",
  },
  {
    event_id: "e3",
    type: "checkout",
    room: "102",
    occurred_at: "2027-01-10T09:00:00Z",
  },
];

function getDefaultLocalDateTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours(),
  )}:${pad(now.getMinutes())}`;
}

export function BookingSyncPanel({
  rooms,
  events,
  loading,
  error,
  submitting,
  onRetry,
  onSendEvent,
  onRunSequence,
  onOpenRoom,
}: BookingSyncPanelProps) {
  const [eventId, setEventId] = useState("update-101");
  const [eventType, setEventType] = useState<BookingEventType>("checkout");
  const [roomNumber, setRoomNumber] = useState(rooms[0]?.room_number || "101");
  const [localDateTime, setLocalDateTime] = useState(getDefaultLocalDateTime);
  const [guestName, setGuestName] = useState("");
  const [lastBatch, setLastBatch] = useState<BookingEventResponse[]>([]);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!eventId.trim() || !localDateTime.trim()) {
      setFormError("Please enter a reference name and pick a date & time.");
      return;
    }

    const parsedDate = new Date(localDateTime);
    if (Number.isNaN(parsedDate.getTime())) {
      setFormError("Please pick a valid date and time.");
      return;
    }

    const res = await onSendEvent({
      event_id: eventId.trim(),
      type: eventType,
      room: roomNumber,
      occurred_at: parsedDate.toISOString(),
      guest_name: eventType === "checkin" && guestName.trim() ? guestName.trim() : undefined,
    });
    if (res) {
      setLastBatch([res]);
    }
  };

  const handleRunSample = async () => {
    setFormError(null);
    const results = await onRunSequence(SAMPLE_SEQUENCE);
    setLastBatch(results);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 space-y-6">
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl text-[#111827]">
                Booking Updates Protection
              </h2>
              <p className="mt-1 text-sm text-[#4B5563]">
                When the front-desk booking system sends updates twice or out of order, Butler
                Housekeeping keeps every room accurate automatically.
              </p>
            </div>
            <ArrowLeftRight className="h-5 w-5 shrink-0 text-[#4B5563]" aria-hidden="true" />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                <ShieldCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>Duplicates Blocked</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                If the same check-out arrives twice, only one cleaning task is created.
              </p>
            </div>
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111827]">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>Late Updates Ignored</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                If an older morning update arrives after a newer check-in, the room stays occupied.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#111827]">
                  Try a Real-World Example
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#4B5563]">
                  Sends Room 101&apos;s check-out twice by mistake, then sends Room 102&apos;s
                  2:00 PM check-in followed by a late 9:00 AM check-out.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting || rooms.length === 0}
                onClick={() => void handleRunSample()}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Running..." : "Try Example Scenario"}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4 border-t border-[#E5E7EB] pt-5">
            <div>
              <h3 className="text-sm font-semibold text-[#111827]">Send a Test Booking Update</h3>
              <p className="text-xs text-[#4B5563]">
                Use the same Reference Name twice to test duplicate protection, or pick an earlier
                time to test late-update protection.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="event-id" className="block text-xs font-medium text-[#4B5563]">
                  Reference Name
                </label>
                <input
                  id="event-id"
                  type="text"
                  value={eventId}
                  onChange={(e) => setEventId(e.target.value)}
                  placeholder="e.g. update-101"
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="event-type" className="block text-xs font-medium text-[#4B5563]">
                  What happened?
                </label>
                <select
                  id="event-type"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as BookingEventType)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm"
                >
                  <option value="checkout">Guest Checked Out</option>
                  <option value="checkin">Guest Checked In</option>
                </select>
              </div>

              <div>
                <label htmlFor="event-room" className="block text-xs font-medium text-[#4B5563]">
                  Which Room?
                </label>
                <select
                  id="event-room"
                  value={roomNumber}
                  onChange={(e) => setRoomNumber(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.room_number}>
                      Room {r.room_number} ({r.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="event-time" className="block text-xs font-medium text-[#4B5563]">
                  When did it happen?
                </label>
                <input
                  id="event-time"
                  type="datetime-local"
                  value={localDateTime}
                  onChange={(e) => setLocalDateTime(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm"
                />
              </div>

              {eventType === "checkin" && (
                <div className="sm:col-span-2">
                  <label htmlFor="event-guest" className="block text-xs font-medium text-[#4B5563]">
                    Guest Name (optional)
                  </label>
                  <input
                    id="event-guest"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="e.g. Jordan Lee"
                    className="mt-1 h-10 w-full rounded-lg border border-[#E5E7EB] px-3 text-sm"
                  />
                </div>
              )}
            </div>

            {formError && (
              <p className="text-sm font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || rooms.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-gray-50 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Send Update
              </button>
            </div>
          </form>
        </section>

        {lastBatch.length > 0 && (
          <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
            <h3 className="font-serif text-xl text-[#111827]">What Happened</h3>
            <ul className="mt-3 space-y-2">
              {lastBatch.map((res, idx) => {
                const meta = EVENT_STATUS_META[res.status];
                return (
                  <li
                    key={`${res.event_id}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenRoom(res.room_number)}
                        className="font-semibold text-[#111827] hover:underline"
                      >
                        Room {res.room_number}
                      </button>{" "}
                      · <span>{EVENT_TYPE_LABEL[res.event_type] ?? res.event_type}</span>
                      <p className="mt-0.5 text-xs text-[#4B5563]">
                        Ref: {res.event_id} · {formatShortDateTime(res.occurred_at)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <aside className="lg:col-span-5">
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
          <h3 className="font-serif text-xl text-[#111827]">Recent Booking Updates</h3>
          <p className="mt-0.5 text-xs text-[#4B5563]">
            Every update received from the booking system is logged here.
          </p>

          {error ? (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-medium">{error}</p>
              <button type="button" onClick={onRetry} className="mt-2 text-xs font-semibold underline">
                Retry loading updates
              </button>
            </div>
          ) : loading && events.length === 0 ? (
            <div className="mt-4 space-y-2.5" aria-busy="true">
              <div className="h-16 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-16 animate-pulse rounded-lg bg-gray-100" />
            </div>
          ) : events.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#E5E7EB] p-6 text-center text-sm text-[#4B5563]">
              No booking updates received yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {events.slice(0, 15).map((ev) => {
                const meta = EVENT_STATUS_META[ev.status];
                return (
                  <li key={ev.event_id} className="rounded-lg border border-[#E5E7EB] p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenRoom(ev.room_number)}
                        className="font-semibold text-[#111827] hover:underline"
                      >
                        Room {ev.room_number} · {EVENT_TYPE_LABEL[ev.event_type] ?? ev.event_type}
                      </button>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[#4B5563]">
                      <span>Ref: {ev.event_id}</span>
                      <span>Time: {formatShortDateTime(ev.occurred_at)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}
