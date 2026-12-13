import type {
  BookingEventPayload,
  BookingEventRecord,
  BookingEventResponse,
  CheckoutResponse,
  Cleaner,
  GuestRequest,
  ResolveGuestRequestPayload,
  RoomBoardResponse,
  RoomDetail,
  Task,
  TaskActionResponse,
} from "../types/housekeeping";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000").replace(
  /\/+$/,
  "",
);

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload?.detail) {
        detail = payload.detail;
      }
    } catch {
      // Fall back to HTTP status text if body is not JSON.
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export const housekeepingApi = {
  getBoard(): Promise<RoomBoardResponse> {
    return request<RoomBoardResponse>("/api/rooms");
  },

  getRoomDetail(roomNumber: string): Promise<RoomDetail> {
    return request<RoomDetail>(`/api/rooms/${encodeURIComponent(roomNumber)}`);
  },

  checkoutRoom(roomNumber: string, actor = "Elena Vance"): Promise<CheckoutResponse> {
    return request<CheckoutResponse>(`/api/rooms/${encodeURIComponent(roomNumber)}/checkout`, {
      method: "POST",
      body: JSON.stringify({ actor }),
    });
  },

  getCleaners(): Promise<Cleaner[]> {
    return request<Cleaner[]>("/api/cleaners");
  },

  getTasks(): Promise<Task[]> {
    return request<Task[]>("/api/tasks");
  },

  assignCleaner(taskId: number, cleanerId: number, actor = "Elena Vance"): Promise<TaskActionResponse> {
    return request<TaskActionResponse>(`/api/tasks/${taskId}/assign`, {
      method: "POST",
      body: JSON.stringify({ cleaner_id: cleanerId, actor }),
    });
  },

  completeTask(taskId: number, actor = "Housekeeping Staff"): Promise<TaskActionResponse> {
    return request<TaskActionResponse>(`/api/tasks/${taskId}/complete`, {
      method: "POST",
      body: JSON.stringify({ actor }),
    });
  },

  submitGuestRequest(
    roomNumber: string,
    message: string,
    actor = "Elena Vance",
  ): Promise<GuestRequest> {
    return request<GuestRequest>("/api/guest-requests", {
      method: "POST",
      body: JSON.stringify({ room_number: roomNumber, message, actor }),
    });
  },

  getGuestRequests(): Promise<GuestRequest[]> {
    return request<GuestRequest[]>("/api/guest-requests");
  },

  getReviewQueue(): Promise<GuestRequest[]> {
    return request<GuestRequest[]>("/api/guest-requests/review");
  },

  resolveGuestRequest(
    requestId: number,
    payload: ResolveGuestRequestPayload,
  ): Promise<GuestRequest> {
    return request<GuestRequest>(`/api/guest-requests/${requestId}/resolve`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getBookingEvents(): Promise<BookingEventRecord[]> {
    return request<BookingEventRecord[]>("/api/events");
  },

  sendBookingEvent(payload: BookingEventPayload): Promise<BookingEventResponse> {
    return request<BookingEventResponse>("/api/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
