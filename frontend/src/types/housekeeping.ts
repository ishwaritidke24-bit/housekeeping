export type RoomStatus = "occupied" | "dirty" | "ready";

export type CleanerAvailability = "available" | "busy" | "off_duty";

export type TaskType = "room_cleaning" | "guest_request" | "maintenance";

export type TaskStatus = "open" | "assigned" | "completed" | "needs_review";

export type TaskPriority = "low" | "normal" | "high" | "urgent";

export type NoteSource = "staff" | "ai_guest_request" | "review_resolution";

export type GuestRequestStatus =
  | "pending"
  | "processed"
  | "needs_review"
  | "failed"
  | "resolved";

export interface BoardSummary {
  total_rooms: number;
  occupied_rooms: number;
  dirty_rooms: number;
  ready_rooms: number;
  pending_tasks: number;
  review_queue_count: number;
}

export interface Cleaner {
  id: number;
  name: string;
  availability: CleanerAvailability;
}

export interface Task {
  id: number;
  room_id: number;
  room_number: string;
  title: string;
  description: string;
  task_type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_cleaner_id: number | null;
  assigned_cleaner_name: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface RoomNote {
  id: number;
  room_id: number;
  content: string;
  source: NoteSource;
  created_at: string;
}

export interface RoomActivity {
  id: number;
  room_id: number;
  task_id: number | null;
  action: string;
  description: string;
  actor: string;
  created_at: string;
}

export interface RoomSummary {
  id: number;
  room_number: string;
  room_type: string;
  status: RoomStatus;
  guest_name: string | null;
  check_in_at: string | null;
  expected_checkout_at: string | null;
  updated_at: string;
  assigned_cleaner: Cleaner | null;
  pending_task_count: number;
  active_cleaning_task_id: number | null;
}

export interface RoomDetail extends RoomSummary {
  tasks: Task[];
  notes: RoomNote[];
  activities: RoomActivity[];
}

export interface RoomBoardResponse {
  summary: BoardSummary;
  rooms: RoomSummary[];
}

export interface CheckoutResponse {
  message: string;
  room: RoomDetail;
  created_task: Task;
}

export interface TaskActionResponse {
  message: string;
  task: Task;
  room: RoomSummary;
  room_status_changed: boolean;
}

export interface GuestRequest {
  id: number;
  room_id: number;
  room_number: string;
  original_message: string;
  processing_status: GuestRequestStatus;
  extracted_data: {
    tasks?: Array<{
      title: string;
      category: string;
      description: string;
      priority?: string;
    }>;
    notes?: Array<{ content: string }>;
    needs_review?: boolean;
    review_reason?: string | null;
    resolution?: {
      resolved_by: string;
      resolved_at: string;
      tasks_created: string[];
      notes_created: string[];
      resolution_note: string | null;
    };
  } | null;
  review_reason: string | null;
  created_at: string;
  updated_at: string;
  created_tasks: Task[];
  created_notes: RoomNote[];
}

export interface ManualTaskInput {
  title: string;
  description: string;
  task_type: "guest_request" | "maintenance";
  priority: TaskPriority;
}

export interface ManualNoteInput {
  content: string;
}

export interface ResolveGuestRequestPayload {
  tasks: ManualTaskInput[];
  notes: ManualNoteInput[];
  resolution_note?: string;
  actor?: string;
}

export type BookingEventType = "checkout" | "checkin";

export type BookingEventStatus = "applied" | "ignored_stale" | "duplicate";

export interface BookingEventPayload {
  event_id: string;
  type: BookingEventType;
  room: string;
  occurred_at: string;
  guest_name?: string;
}

export interface BookingEventResponse {
  event_id: string;
  room_number: string;
  event_type: string;
  occurred_at: string;
  status: BookingEventStatus;
  message: string;
}

export interface BookingEventRecord {
  event_id: string;
  room_number: string;
  event_type: string;
  occurred_at: string;
  received_at: string;
  status: BookingEventStatus;
}
