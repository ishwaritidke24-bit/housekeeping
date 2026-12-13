import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, ListChecks, UserCheck, X } from "lucide-react";
import type { Cleaner, Task, TaskType } from "../../types/housekeeping";
import {
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
  formatShortDateTime,
  formatTimeAgo,
} from "../../utils/formatters";

interface PendingTasksDrawerProps {
  open: boolean;
  tasks: Task[];
  cleaners: Cleaner[];
  loading: boolean;
  error: string | null;
  actionPending: boolean;
  onClose: () => void;
  onRetry: () => void;
  onOpenRoom: (roomNumber: string) => void;
  onAssignCleaner: (taskId: number, cleanerId: number) => Promise<void>;
  onCompleteTask: (taskId: number) => Promise<void>;
}

const FILTER_OPTIONS: Array<{ value: TaskType | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "room_cleaning", label: "Room Cleaning" },
  { value: "guest_request", label: "Guest Request" },
  { value: "maintenance", label: "Maintenance" },
];

export function PendingTasksDrawer({
  open,
  tasks,
  cleaners,
  loading,
  error,
  actionPending,
  onClose,
  onRetry,
  onOpenRoom,
  onAssignCleaner,
  onCompleteTask,
}: PendingTasksDrawerProps) {
  const [typeFilter, setTypeFilter] = useState<TaskType | "all">("all");
  const [selectedCleaners, setSelectedCleaners] = useState<Record<number, string>>({});

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const pendingTasks = tasks.filter((t) => t.status !== "completed");
  const filteredTasks =
    typeFilter === "all"
      ? pendingTasks
      : pendingTasks.filter((t) => t.task_type === typeFilter);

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
        aria-label="All pending tasks"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-[#E5E7EB] bg-white"
      >
        <div className="flex items-start justify-between border-b border-[#E5E7EB] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-serif text-2xl text-[#111827]">Pending Tasks</h2>
              <span className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-2.5 py-0.5 text-xs font-semibold text-[#111827]">
                {pendingTasks.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4B5563]">
              Active cleaning, guest service, and maintenance tasks across all rooms.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pending tasks"
            className="rounded-lg border border-[#E5E7EB] p-1.5 text-[#4B5563] hover:bg-[#F9FAFB] hover:text-[#111827]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-[#E5E7EB] bg-[#F9FAFB] px-6 py-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter pending tasks">
            {FILTER_OPTIONS.map((opt) => {
              const count =
                opt.value === "all"
                  ? pendingTasks.length
                  : pendingTasks.filter((t) => t.task_type === opt.value).length;
              const isActive = typeFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTypeFilter(opt.value)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-[#111827] bg-[#111827] text-white"
                      : "border-[#E5E7EB] bg-white text-[#4B5563] hover:text-[#111827]"
                  }`}
                >
                  {opt.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
          {loading && tasks.length === 0 && (
            <div className="space-y-3" aria-busy="true">
              <div className="h-28 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-28 animate-pulse rounded-lg bg-gray-100" />
              <div className="h-28 animate-pulse rounded-lg bg-gray-100" />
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
                    Retry loading tasks
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && !error && filteredTasks.length === 0 && (
            <div className="rounded-lg border border-dashed border-[#E5E7EB] px-6 py-10 text-center">
              <ListChecks className="mx-auto h-7 w-7 text-emerald-700" aria-hidden="true" />
              <p className="mt-2 font-serif text-xl text-[#111827]">No pending tasks</p>
              <p className="mt-1 text-sm text-[#4B5563]">
                {typeFilter === "all"
                  ? "All room cleaning and guest service tasks are completed."
                  : `No pending ${TASK_TYPE_LABELS[typeFilter].toLowerCase()} tasks right now.`}
              </p>
            </div>
          )}

          {filteredTasks.map((task) => {
            const chosenCleaner = getSelectedCleanerId(task);
            return (
              <article
                key={task.id}
                className="rounded-lg border border-[#E5E7EB] bg-white p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRoom(task.room_number);
                        }}
                        className="font-serif text-lg text-[#111827] hover:underline"
                      >
                        Room {task.room_number}
                      </button>
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-[#111827]">
                        {TASK_TYPE_LABELS[task.task_type]}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          task.status === "assigned"
                            ? "border-sky-200 bg-sky-50 text-sky-800"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {TASK_STATUS_LABELS[task.status]}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-[#111827]">{task.title}</h3>
                    {task.description && (
                      <p className="text-xs leading-relaxed text-[#4B5563]">{task.description}</p>
                    )}
                  </div>

                  <span className="shrink-0 rounded border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-0.5 text-[11px] font-medium text-[#4B5563]">
                    Priority: {PRIORITY_LABELS[task.priority]}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#4B5563]">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {task.assigned_cleaner_name ? (
                      <span>
                        Assigned to{" "}
                        <strong className="font-medium text-[#111827]">
                          {task.assigned_cleaner_name}
                        </strong>
                      </span>
                    ) : (
                      <span>Unassigned</span>
                    )}
                  </span>

                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      Created {formatShortDateTime(task.created_at)} ({formatTimeAgo(task.created_at)})
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-[#E5E7EB] pt-3">
                  <select
                    aria-label={`Assign cleaner for ${task.title}`}
                    value={chosenCleaner}
                    onChange={(e) =>
                      setSelectedCleaners((prev) => ({
                        ...prev,
                        [task.id]: e.target.value,
                      }))
                    }
                    className="h-8 min-w-[160px] flex-1 rounded border border-[#E5E7EB] bg-white px-2.5 text-xs text-[#111827]"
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
                    disabled={actionPending || !chosenCleaner}
                    onClick={() => onAssignCleaner(task.id, Number(chosenCleaner))}
                    className="h-8 rounded border border-[#E5E7EB] bg-white px-3 text-xs font-medium text-[#111827] hover:bg-[#F9FAFB] disabled:opacity-50"
                  >
                    Assign
                  </button>
                  <button
                    type="button"
                    disabled={actionPending}
                    onClick={() => onCompleteTask(task.id)}
                    className="inline-flex h-8 items-center gap-1.5 rounded bg-[#111827] px-3 text-xs font-medium text-white hover:bg-gray-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Complete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
