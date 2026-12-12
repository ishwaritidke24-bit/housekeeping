import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  LogOut,
  Sparkles,
  User,
  UserCheck,
  X,
} from "lucide-react";
import type { Cleaner, RoomDetail, Task } from "../../types/housekeeping";
import {
  PRIORITY_LABELS,
  ROOM_STATUS_META,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  formatShortDateTime,
  formatTimeAgo,
} from "../../utils/formatters";

interface RoomDetailDrawerProps {
  roomNumber: string | null;
  detail: RoomDetail | null;
  cleaners: Cleaner[];
  loading: boolean;
  error: string | null;
  actionPending: boolean;
  onClose: () => void;
  onRetry: () => void;
  onCheckout: (roomNumber: string) => Promise<void>;
  onAssignCleaner: (taskId: number, cleanerId: number) => Promise<void>;
  onCompleteTask: (taskId: number) => Promise<void>;
}

export function RoomDetailDrawer({
  roomNumber,
  detail,
  cleaners,
  loading,
  error,
  actionPending,
  onClose,
  onRetry,
  onCheckout,
  onAssignCleaner,
  onCompleteTask,
}: RoomDetailDrawerProps) {
  const [confirmingCheckout, setConfirmingCheckout] = useState(false);
  const [selectedCleaners, setSelectedCleaners] = useState<Record<number, string>>({});

  useEffect(() => {
    setConfirmingCheckout(false);
  }, [roomNumber]);

  useEffect(() => {
    if (!roomNumber) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [roomNumber, onClose]);

  if (!roomNumber) return null;

  const statusMeta = detail ? ROOM_STATUS_META[detail.status] : null;
  const activeCleaningTask: Task | undefined = detail?.tasks.find(
    (t) => t.task_type === "room_cleaning" && t.status !== "completed",
  );

  const getSelectedCleanerId = (task: Task): string => {
    if (selectedCleaners[task.id] !== undefined) {
      return selectedCleaners[task.id];
    }
    return task.assigned_cleaner_id ? String(task.assigned_cleaner_id) : "";
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-gray-900/30" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Room ${roomNumber} details`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[#E5E7EB] bg-white"
      >
        <div className="flex items-start justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-2xl text-[#111827]">Room {roomNumber}</h2>
              {statusMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              )}
            </div>
            {detail && <p className="mt-0.5 text-sm text-[#4B5563]">{detail.room_type}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close room details"
            className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {loading && !detail && (
            <div className="space-y-4" aria-busy="true">
              <div className="h-24 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-32 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-32 animate-pulse rounded-lg bg-gray-100" />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="mt-2 text-xs font-semibold underline"
                  >
                    Retry loading room
                  </button>
                </div>
              </div>
            </div>
          )}

          {detail && (
            <>
              {/* Stay & Cleaner Overview */}
              <section className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <User className="h-3.5 w-3.5" aria-hidden="true" />
                      Guest
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#111827]">
                      {detail.guest_name || "No current guest"}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      Assigned Cleaner
                    </dt>
                    <dd className="mt-0.5 font-medium text-[#111827]">
                      {detail.assigned_cleaner ? detail.assigned_cleaner.name : "Unassigned"}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      Check-in
                    </dt>
                    <dd className="mt-0.5 text-[#111827]">
                      {formatShortDateTime(detail.check_in_at)}
                    </dd>
                  </div>

                  <div>
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563]">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {detail.status === "occupied" ? "Expected Checkout" : "Last Checkout / Arrival"}
                    </dt>
                    <dd className="mt-0.5 text-[#111827]">
                      {formatShortDateTime(detail.expected_checkout_at)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Status-Dependent Operational Actions */}
              <section aria-label="Room actions" className="rounded-lg border border-[#E5E7EB] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                  Shift Action
                </h3>

                {detail.status === "occupied" && (
                  <div className="mt-3">
                    {!confirmingCheckout ? (
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-[#4B5563]">
                          Checking out marks Room {detail.room_number} dirty and creates a turnover
                          cleaning task.
                        </p>
                        <button
                          type="button"
                          disabled={actionPending}
                          onClick={() => setConfirmingCheckout(true)}
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#111827] px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          <LogOut className="h-4 w-4" aria-hidden="true" />
                          Check Guest Out
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p className="text-sm font-medium text-amber-950">
                          Confirm checkout for {detail.guest_name || `Room ${detail.room_number}`}?
                        </p>
                        <p className="mt-0.5 text-xs text-amber-800">
                          This will change room status to Dirty and open one turnover cleaning task.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={actionPending}
                            onClick={async () => {
                              await onCheckout(detail.room_number);
                              setConfirmingCheckout(false);
                            }}
                            className="rounded-lg bg-[#111827] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                          >
                            {actionPending ? "Checking out..." : "Confirm Check Out"}
                          </button>
                          <button
                            type="button"
                            disabled={actionPending}
                            onClick={() => setConfirmingCheckout(false)}
                            className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {detail.status === "dirty" && (
                  <div className="mt-3 space-y-3">
                    {activeCleaningTask ? (
                      <>
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                          <p className="text-sm font-medium text-[#111827]">
                            {activeCleaningTask.title}
                          </p>
                          <p className="mt-0.5 text-xs text-[#4B5563]">
                            {activeCleaningTask.description}
                          </p>
                        </div>

                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <label htmlFor="primary-cleaner-select" className="sr-only">
                            Assign cleaner
                          </label>
                          <select
                            id="primary-cleaner-select"
                            value={getSelectedCleanerId(activeCleaningTask)}
                            onChange={(e) =>
                              setSelectedCleaners((prev) => ({
                                ...prev,
                                [activeCleaningTask.id]: e.target.value,
                              }))
                            }
                            className="h-10 flex-1 rounded-lg border border-[#E5E7EB] bg-white px-3 text-sm text-[#111827] focus:border-[#111827] focus:outline-none"
                          >
                            <option value="">Select cleaner...</option>
                            {cleaners.map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                {c.name} ({c.availability.replace("_", " ")})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={actionPending || !getSelectedCleanerId(activeCleaningTask)}
                            onClick={() =>
                              onAssignCleaner(
                                activeCleaningTask.id,
                                Number(getSelectedCleanerId(activeCleaningTask)),
                              )
                            }
                            className="h-10 rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-sm font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50"
                          >
                            Assign Cleaner
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={actionPending}
                          onClick={() => onCompleteTask(activeCleaningTask.id)}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          {actionPending ? "Updating..." : "Mark Cleaning Complete (Set Ready)"}
                        </button>
                      </>
                    ) : (
                      <p className="text-sm text-[#4B5563]">
                        This room is marked dirty and has no open cleaning task.
                      </p>
                    )}
                  </div>
                )}

                {detail.status === "ready" && (
                  <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <Sparkles className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>
                      Room {detail.room_number} is clean, inspected, and ready for guest check-in.
                    </span>
                  </div>
                )}
              </section>

              {/* Tasks Associated with Room */}
              <section>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="font-serif text-lg text-[#111827]">
                    Tasks ({detail.tasks.length})
                  </h3>
                </div>

                {detail.tasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E5E7EB] p-4 text-sm text-[#4B5563]">
                    No tasks logged for this room.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {detail.tasks.map((task) => {
                      const isCompleted = task.status === "completed";
                      const chosenCleaner = getSelectedCleanerId(task);
                      return (
                        <div
                          key={task.id}
                          className="rounded-lg border border-[#E5E7EB] bg-white p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p
                                className={`text-sm font-medium ${
                                  isCompleted ? "text-[#4B5563] line-through" : "text-[#111827]"
                                }`}
                              >
                                {task.title}
                              </p>
                              {task.description && (
                                <p className="mt-0.5 text-xs text-[#4B5563]">{task.description}</p>
                              )}
                            </div>
                            <span className="shrink-0 rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#4B5563]">
                              {TASK_STATUS_LABELS[task.status]}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#4B5563]">
                            <span className="rounded bg-gray-100 px-2 py-0.5 font-medium text-[#111827]">
                              {TASK_TYPE_LABELS[task.task_type]}
                            </span>
                            <span>Priority: {PRIORITY_LABELS[task.priority]}</span>
                            {task.assigned_cleaner_name && (
                              <span>· Cleaner: {task.assigned_cleaner_name}</span>
                            )}
                            {task.completed_at && (
                              <span>· Done {formatShortDateTime(task.completed_at)}</span>
                            )}
                          </div>

                          {!isCompleted && (
                            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-2.5">
                              <select
                                aria-label={`Assign cleaner for ${task.title}`}
                                value={chosenCleaner}
                                onChange={(e) =>
                                  setSelectedCleaners((prev) => ({
                                    ...prev,
                                    [task.id]: e.target.value,
                                  }))
                                }
                                className="h-8 flex-1 rounded border border-[#E5E7EB] bg-white px-2 text-xs text-[#111827]"
                              >
                                <option value="">Select cleaner...</option>
                                {cleaners.map((c) => (
                                  <option key={c.id} value={String(c.id)}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={actionPending || !chosenCleaner}
                                onClick={() => onAssignCleaner(task.id, Number(chosenCleaner))}
                                className="h-8 rounded border border-[#E5E7EB] bg-white px-2.5 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50"
                              >
                                Assign
                              </button>
                              <button
                                type="button"
                                disabled={actionPending}
                                onClick={() => onCompleteTask(task.id)}
                                className="h-8 rounded bg-[#111827] px-2.5 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                              >
                                Complete
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Room Notes & Guest Instructions */}
              <section>
                <div className="mb-2.5 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
                  <h3 className="font-serif text-lg text-[#111827]">
                    Notes & Guest Instructions ({detail.notes.length})
                  </h3>
                </div>

                {detail.notes.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E5E7EB] p-4 text-sm text-[#4B5563]">
                    No guest instructions or room notes recorded.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {detail.notes.map((note) => (
                      <li
                        key={note.id}
                        className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-sm text-[#111827]"
                      >
                        <p>{note.content}</p>
                        <p className="mt-1 text-[11px] text-[#4B5563]">
                          Source: {note.source.replace(/_/g, " ")} · {formatTimeAgo(note.created_at)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Recent Room Activity */}
              <section>
                <div className="mb-2.5 flex items-center gap-2">
                  <History className="h-4 w-4 text-[#4B5563]" aria-hidden="true" />
                  <h3 className="font-serif text-lg text-[#111827]">Recent Activity</h3>
                </div>

                {detail.activities.length === 0 ? (
                  <p className="text-sm text-[#4B5563]">No activity recorded yet.</p>
                ) : (
                  <ol className="space-y-2.5 border-l border-[#E5E7EB] pl-4">
                    {detail.activities.map((activity) => (
                      <li key={activity.id} className="relative text-sm">
                        <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-gray-400" />
                        <p className="text-[#111827]">{activity.description}</p>
                        <p className="mt-0.5 text-xs text-[#4B5563]">
                          {activity.actor} · {formatShortDateTime(activity.created_at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
