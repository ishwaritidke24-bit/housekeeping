import { useState } from "react";
import { AlertCircle, CheckCircle2, Inbox, Plus } from "lucide-react";
import type {
  GuestRequest,
  ResolveGuestRequestPayload,
  TaskPriority,
} from "../../types/housekeeping";
import { REQUEST_STATUS_META, formatShortDateTime } from "../../utils/formatters";

interface ReviewQueuePanelProps {
  items: GuestRequest[];
  loading: boolean;
  error: string | null;
  resolvingId: number | null;
  onRetry: () => void;
  onResolve: (requestId: number, payload: ResolveGuestRequestPayload) => Promise<void>;
  onOpenRoom: (roomNumber: string) => void;
}

interface DraftResolution {
  addTask: boolean;
  taskTitle: string;
  taskDescription: string;
  taskType: "guest_request" | "maintenance";
  taskPriority: TaskPriority;
  noteContent: string;
  resolutionNote: string;
}

const DEFAULT_DRAFT: DraftResolution = {
  addTask: true,
  taskTitle: "",
  taskDescription: "",
  taskType: "guest_request",
  taskPriority: "normal",
  noteContent: "",
  resolutionNote: "",
};

export function ReviewQueuePanel({
  items,
  loading,
  error,
  resolvingId,
  onRetry,
  onResolve,
  onOpenRoom,
}: ReviewQueuePanelProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, DraftResolution>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const getDraft = (id: number): DraftResolution => drafts[id] ?? DEFAULT_DRAFT;

  const updateDraft = (id: number, patch: Partial<DraftResolution>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...getDraft(id), ...patch },
    }));
  };

  const handleResolveSubmit = async (req: GuestRequest) => {
    setValidationError(null);
    const draft = getDraft(req.id);

    const tasks =
      draft.addTask && draft.taskTitle.trim()
        ? [
            {
              title: draft.taskTitle.trim(),
              description: draft.taskDescription.trim() || req.original_message,
              task_type: draft.taskType,
              priority: draft.taskPriority,
            },
          ]
        : [];

    const notes = draft.noteContent.trim() ? [{ content: draft.noteContent.trim() }] : [];
    const resolutionNote = draft.resolutionNote.trim();

    if (tasks.length === 0 && notes.length === 0 && !resolutionNote) {
      setValidationError(
        "Please create a task, add a room note, or enter a resolution explanation before resolving.",
      );
      return;
    }

    await onResolve(req.id, {
      tasks,
      notes,
      resolution_note: resolutionNote || undefined,
      actor: "Elena Vance",
    });
    setExpandedId(null);
  };

  return (
    <section className="space-y-4">
      <div className="rounded-lg border border-[#E5E7EB] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-[#111827]">Human Review Queue</h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              Unclear or failed AI guest requests are preserved here so nothing is ever lost.
            </p>
          </div>
          <span className="rounded-full border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1 text-xs font-semibold text-[#111827]">
            {items.length} awaiting review
          </span>
        </div>

        {error ? (
          <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">{error}</p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-2 text-xs font-semibold underline"
                >
                  Retry loading review queue
                </button>
              </div>
            </div>
          </div>
        ) : loading && items.length === 0 ? (
          <div className="mt-6 space-y-3" aria-busy="true">
            <div className="h-24 animate-pulse rounded-lg bg-gray-100" />
            <div className="h-24 animate-pulse rounded-lg bg-gray-100" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-lg border border-dashed border-[#E5E7EB] px-6 py-10 text-center">
            <Inbox className="mx-auto h-7 w-7 text-emerald-700" aria-hidden="true" />
            <p className="mt-2 font-serif text-xl text-[#111827]">Review queue is clear</p>
            <p className="mt-1 text-sm text-[#4B5563]">
              All guest requests have been parsed or manually resolved.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {items.map((item) => {
              const statusMeta = REQUEST_STATUS_META[item.processing_status];
              const isExpanded = expandedId === item.id;
              const draft = getDraft(item.id);
              const isResolving = resolvingId === item.id;

              return (
                <article
                  key={item.id}
                  className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenRoom(item.room_number)}
                          className="font-serif text-lg text-[#111827] hover:underline"
                        >
                          Room {item.room_number}
                        </button>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-xs text-[#4B5563]">
                          Received {formatShortDateTime(item.created_at)}
                        </span>
                      </div>

                      <p className="rounded border border-[#E5E7EB] bg-white px-3 py-2 text-sm text-[#111827]">
                        &ldquo;{item.original_message}&rdquo;
                      </p>

                      {item.review_reason && (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{item.review_reason}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setValidationError(null);
                        setExpandedId(isExpanded ? null : item.id);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-gray-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      {isExpanded ? "Hide Form" : "Resolve Manually"}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 space-y-4 border-t border-[#E5E7EB] pt-4">
                      <div className="rounded-lg border border-[#E5E7EB] bg-white p-3.5 space-y-3">
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#111827]">
                          <input
                            type="checkbox"
                            checked={draft.addTask}
                            onChange={(e) => updateDraft(item.id, { addTask: e.target.checked })}
                            className="rounded border-gray-300"
                          />
                          Create task for Room {item.room_number}
                        </label>

                        {draft.addTask && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="sm:col-span-2">
                              <label className="block text-xs text-[#4B5563]">Task Title</label>
                              <input
                                type="text"
                                value={draft.taskTitle}
                                onChange={(e) =>
                                  updateDraft(item.id, { taskTitle: e.target.value })
                                }
                                placeholder="e.g. Inspect room AC unit"
                                className="mt-1 h-9 w-full rounded border border-[#E5E7EB] px-3 text-sm"
                              />
                            </div>

                            <div>
                              <label className="block text-xs text-[#4B5563]">Category</label>
                              <select
                                value={draft.taskType}
                                onChange={(e) =>
                                  updateDraft(item.id, {
                                    taskType: e.target.value as "guest_request" | "maintenance",
                                  })
                                }
                                className="mt-1 h-9 w-full rounded border border-[#E5E7EB] bg-white px-2.5 text-sm"
                              >
                                <option value="guest_request">Guest Request</option>
                                <option value="maintenance">Maintenance</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs text-[#4B5563]">Priority</label>
                              <select
                                value={draft.taskPriority}
                                onChange={(e) =>
                                  updateDraft(item.id, {
                                    taskPriority: e.target.value as TaskPriority,
                                  })
                                }
                                className="mt-1 h-9 w-full rounded border border-[#E5E7EB] bg-white px-2.5 text-sm"
                              >
                                <option value="low">Low</option>
                                <option value="normal">Normal</option>
                                <option value="high">High</option>
                                <option value="urgent">Urgent</option>
                              </select>
                            </div>

                            <div className="sm:col-span-2">
                              <label className="block text-xs text-[#4B5563]">
                                Task Description
                              </label>
                              <input
                                type="text"
                                value={draft.taskDescription}
                                onChange={(e) =>
                                  updateDraft(item.id, { taskDescription: e.target.value })
                                }
                                placeholder="Optional details (defaults to original guest message)"
                                className="mt-1 h-9 w-full rounded border border-[#E5E7EB] px-3 text-sm"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-[#4B5563]">
                            Add Room Note (optional)
                          </label>
                          <input
                            type="text"
                            value={draft.noteContent}
                            onChange={(e) => updateDraft(item.id, { noteContent: e.target.value })}
                            placeholder="e.g. Do not clean room today"
                            className="mt-1 h-9 w-full rounded border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#4B5563]">
                            Resolution Explanation
                          </label>
                          <input
                            type="text"
                            value={draft.resolutionNote}
                            onChange={(e) =>
                              updateDraft(item.id, { resolutionNote: e.target.value })
                            }
                            placeholder="e.g. Confirmed details directly with guest"
                            className="mt-1 h-9 w-full rounded border border-[#E5E7EB] bg-white px-3 text-sm"
                          />
                        </div>
                      </div>

                      {validationError && (
                        <p className="text-xs font-medium text-rose-700" role="alert">
                          {validationError}
                        </p>
                      )}

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedId(null)}
                          className="rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-gray-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isResolving}
                          onClick={() => handleResolveSubmit(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {isResolving ? "Saving..." : "Record Outcome & Resolve"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
