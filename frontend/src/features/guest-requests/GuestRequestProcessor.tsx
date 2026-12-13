import { useState } from "react";
import { AlertTriangle, CheckCircle2, Send, Sparkles } from "lucide-react";
import type { GuestRequest, RoomSummary } from "../../types/housekeeping";
import { REQUEST_STATUS_META, formatShortDateTime } from "../../utils/formatters";

interface GuestRequestProcessorProps {
  rooms: RoomSummary[];
  requests: GuestRequest[];
  loading: boolean;
  error: string | null;
  submitting: boolean;
  onRetry: () => void;
  onSubmit: (roomNumber: string, message: string) => Promise<GuestRequest | null>;
  onOpenReviewQueue: () => void;
  onOpenRoom: (roomNumber: string) => void;
}

const SAMPLE_MESSAGES = [
  "I need two extra towels, and please skip cleaning today.",
  "Please send two extra towels.",
  "Do not clean my room today.",
  "The AC isn't working.",
  "I need something later.",
];

export function GuestRequestProcessor({
  rooms,
  requests,
  loading,
  error,
  submitting,
  onRetry,
  onSubmit,
  onOpenReviewQueue,
  onOpenRoom,
}: GuestRequestProcessorProps) {
  const [selectedRoom, setSelectedRoom] = useState<string>(rooms[0]?.room_number || "101");
  const [message, setMessage] = useState("");
  const [lastResult, setLastResult] = useState<GuestRequest | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedRoom) {
      setFormError("Please select a room before submitting.");
      return;
    }
    if (!message.trim()) {
      setFormError("Please enter the guest message.");
      return;
    }

    const result = await onSubmit(selectedRoom, message.trim());
    if (result) {
      setLastResult(result);
      setMessage("");
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="lg:col-span-7 space-y-6">
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl text-[#111827]">AI Guest Request Processor</h2>
              <p className="mt-1 text-sm text-[#4B5563]">
                Select the guest&apos;s room and paste their message. Requests are saved safely and
                parsed into structured tasks or room notes.
              </p>
            </div>
            <Sparkles className="h-5 w-5 shrink-0 text-[#4B5563]" aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="guest-request-room"
                className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
              >
                Room (Staff-Verified)
              </label>
              <select
                id="guest-request-room"
                value={selectedRoom}
                onChange={(e) => setSelectedRoom(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#111827] focus:border-[#111827] focus:outline-none"
              >
                {rooms.map((room) => (
                  <option key={room.id} value={room.room_number}>
                    Room {room.room_number} — {room.room_type} ({room.status})
                    {room.guest_name ? ` · ${room.guest_name}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="guest-request-message"
                className="block text-xs font-semibold uppercase tracking-wider text-[#4B5563]"
              >
                Guest Message
              </label>
              <textarea
                id="guest-request-message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder='e.g. "I need two extra towels, and please skip cleaning today."'
                className="mt-1.5 w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-gray-400 focus:border-[#111827] focus:outline-none"
              />
            </div>

            <div>
              <p className="text-xs text-[#4B5563]">Quick examples:</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SAMPLE_MESSAGES.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setMessage(sample)}
                    className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-1 text-xs text-[#4B5563] hover:border-gray-300 hover:text-[#111827]"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p className="text-sm font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={submitting || rooms.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-[#111827] px-4 py-2.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting ? "Processing message..." : "Process Guest Message"}
              </button>
            </div>
          </form>
        </section>

        {lastResult && (
          <section
            aria-label="Latest AI extraction result"
            className="rounded-lg border border-[#E5E7EB] bg-white p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-serif text-xl text-[#111827]">
                Interpretation for Room {lastResult.room_number}
              </h3>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                  REQUEST_STATUS_META[lastResult.processing_status].badgeClass
                }`}
              >
                {REQUEST_STATUS_META[lastResult.processing_status].label}
              </span>
            </div>

            <p className="mt-2 rounded bg-[#F9FAFB] px-3 py-2 text-sm italic text-[#4B5563]">
              &ldquo;{lastResult.original_message}&rdquo;
            </p>

            {lastResult.processing_status === "processed" ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Structured actions saved to Room {lastResult.room_number}</span>
                </div>

                {lastResult.created_tasks.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                      Created Tasks
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {lastResult.created_tasks.map((task) => (
                        <li
                          key={task.id}
                          className="rounded border border-[#E5E7EB] px-3 py-2 text-sm"
                        >
                          <span className="font-medium text-[#111827]">{task.title}</span>
                          <span className="ml-2 text-xs text-[#4B5563]">
                            ({task.task_type.replace("_", " ")})
                          </span>
                          {task.description && (
                            <p className="mt-0.5 text-xs text-[#4B5563]">{task.description}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {lastResult.created_notes.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                      Created Room Notes
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {lastResult.created_notes.map((note) => (
                        <li
                          key={note.id}
                          className="rounded border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-sm text-[#111827]"
                        >
                          {note.content}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onOpenRoom(lastResult.room_number)}
                  className="text-xs font-semibold text-[#111827] underline"
                >
                  Inspect Room {lastResult.room_number} details →
                </button>
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Routed to Human Review Queue</p>
                    <p className="mt-0.5 text-xs text-amber-800">
                      {lastResult.review_reason || "Message requires staff verification."}
                    </p>
                    <button
                      type="button"
                      onClick={onOpenReviewQueue}
                      className="mt-2 text-xs font-semibold underline"
                    >
                      Open Review Queue →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Recent Guest Requests Log */}
      <aside className="lg:col-span-5">
        <section className="rounded-lg border border-[#E5E7EB] bg-white p-5">
          <h3 className="font-serif text-xl text-[#111827]">Recent Guest Messages</h3>
          <p className="mt-0.5 text-xs text-[#4B5563]">
            Original messages are always retained for auditability.
          </p>

          {error ? (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <p className="font-medium">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-2 text-xs font-semibold underline"
              >
                Retry loading messages
              </button>
            </div>
          ) : loading && requests.length === 0 ? (
            <div className="mt-4 space-y-3" aria-busy="true">
              <div className="h-20 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-20 animate-pulse rounded-lg bg-gray-100" />
            </div>
          ) : requests.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#E5E7EB] p-6 text-center text-sm text-[#4B5563]">
              No guest messages submitted yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {requests.slice(0, 10).map((req) => {
                const statusMeta = REQUEST_STATUS_META[req.processing_status];
                return (
                  <li key={req.id} className="rounded-lg border border-[#E5E7EB] p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenRoom(req.room_number)}
                        className="font-semibold text-[#111827] hover:underline"
                      >
                        Room {req.room_number}
                      </button>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[#111827]">&ldquo;{req.original_message}&rdquo;</p>
                    {req.review_reason && (
                      <p className="mt-1 text-xs text-amber-800">{req.review_reason}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-[#4B5563]">
                      {formatShortDateTime(req.created_at)}
                    </p>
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
