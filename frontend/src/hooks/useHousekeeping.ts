import { useCallback, useEffect, useState } from "react";
import { ApiError, housekeepingApi } from "../services/api";
import type {
  BoardSummary,
  Cleaner,
  GuestRequest,
  ResolveGuestRequestPayload,
  RoomDetail,
  RoomSummary,
} from "../types/housekeeping";
import type { ToastMessage } from "../components/ToastBanner";

export function useHousekeeping() {
  const [summary, setSummary] = useState<BoardSummary | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [cleaners, setCleaners] = useState<Cleaner[]>([]);
  const [guestRequests, setGuestRequests] = useState<GuestRequest[]>([]);
  const [reviewQueue, setReviewQueue] = useState<GuestRequest[]>([]);

  const [boardLoading, setBoardLoading] = useState(true);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);

  const [selectedRoomNumber, setSelectedRoomNumber] = useState<string | null>(null);
  const [roomDetail, setRoomDetail] = useState<RoomDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [actionPending, setActionPending] = useState(false);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ id: Date.now(), type, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const loadBoard = useCallback(async () => {
    setBoardLoading(true);
    setBoardError(null);
    try {
      const [boardRes, cleanersRes] = await Promise.all([
        housekeepingApi.getBoard(),
        housekeepingApi.getCleaners(),
      ]);
      setSummary(boardRes.summary);
      setRooms(boardRes.rooms);
      setCleaners(cleanersRes);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not connect to backend API.";
      setBoardError(msg);
    } finally {
      setBoardLoading(false);
    }
  }, []);

  const loadRequestsAndReview = useCallback(async () => {
    setReviewLoading(true);
    try {
      const [allReqs, queueReqs] = await Promise.all([
        housekeepingApi.getGuestRequests(),
        housekeepingApi.getReviewQueue(),
      ]);
      setGuestRequests(allReqs);
      setReviewQueue(queueReqs);
    } catch {
      // Errors on secondary tabs are surfaced on action or retry.
    } finally {
      setReviewLoading(false);
    }
  }, []);

  const loadRoomDetail = useCallback(async (roomNumber: string) => {
    setDetailLoading(true);
    setDetailError(null);
    try {
      const detail = await housekeepingApi.getRoomDetail(roomNumber);
      setRoomDetail(detail);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to load room details.";
      setDetailError(msg);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoard();
    void loadRequestsAndReview();
  }, [loadBoard, loadRequestsAndReview]);

  const openRoom = useCallback(
    (roomNumber: string) => {
      setSelectedRoomNumber(roomNumber);
      setRoomDetail(null);
      void loadRoomDetail(roomNumber);
    },
    [loadRoomDetail],
  );

  const closeRoom = useCallback(() => {
    setSelectedRoomNumber(null);
    setRoomDetail(null);
    setDetailError(null);
  }, []);

  const checkoutRoom = useCallback(
    async (roomNumber: string) => {
      setActionPending(true);
      try {
        const res = await housekeepingApi.checkoutRoom(roomNumber);
        setRoomDetail(res.room);
        showToast("success", res.message);
        await loadBoard();
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Checkout failed.";
        showToast("error", msg);
      } finally {
        setActionPending(false);
      }
    },
    [loadBoard, showToast],
  );

  const assignCleaner = useCallback(
    async (taskId: number, cleanerId: number) => {
      setActionPending(true);
      try {
        const res = await housekeepingApi.assignCleaner(taskId, cleanerId);
        showToast("success", res.message);
        await Promise.all([
          loadBoard(),
          selectedRoomNumber ? loadRoomDetail(selectedRoomNumber) : Promise.resolve(),
        ]);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Cleaner assignment failed.";
        showToast("error", msg);
      } finally {
        setActionPending(false);
      }
    },
    [loadBoard, loadRoomDetail, selectedRoomNumber, showToast],
  );

  const completeTask = useCallback(
    async (taskId: number) => {
      setActionPending(true);
      try {
        const res = await housekeepingApi.completeTask(taskId);
        showToast("success", res.message);
        await Promise.all([
          loadBoard(),
          selectedRoomNumber ? loadRoomDetail(selectedRoomNumber) : Promise.resolve(),
        ]);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Task completion failed.";
        showToast("error", msg);
      } finally {
        setActionPending(false);
      }
    },
    [loadBoard, loadRoomDetail, selectedRoomNumber, showToast],
  );

  const submitGuestRequest = useCallback(
    async (roomNumber: string, message: string): Promise<GuestRequest | null> => {
      setSubmittingRequest(true);
      try {
        const created = await housekeepingApi.submitGuestRequest(roomNumber, message);
        if (created.processing_status === "processed") {
          showToast(
            "success",
            `Processed guest request for Room ${created.room_number}.`,
          );
        } else {
          showToast(
            "error",
            `Request for Room ${created.room_number} preserved in Review Queue.`,
          );
        }
        await Promise.all([
          loadBoard(),
          loadRequestsAndReview(),
          selectedRoomNumber === roomNumber ? loadRoomDetail(roomNumber) : Promise.resolve(),
        ]);
        return created;
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Failed to submit guest request.";
        showToast("error", msg);
        return null;
      } finally {
        setSubmittingRequest(false);
      }
    },
    [loadBoard, loadRequestsAndReview, loadRoomDetail, selectedRoomNumber, showToast],
  );

  const resolveGuestRequest = useCallback(
    async (requestId: number, payload: ResolveGuestRequestPayload) => {
      setResolvingId(requestId);
      try {
        const resolved = await housekeepingApi.resolveGuestRequest(requestId, payload);
        showToast("success", `Resolved request #${resolved.id} for Room ${resolved.room_number}.`);
        await Promise.all([
          loadBoard(),
          loadRequestsAndReview(),
          selectedRoomNumber === resolved.room_number
            ? loadRoomDetail(resolved.room_number)
            : Promise.resolve(),
        ]);
      } catch (err) {
        const msg = err instanceof ApiError ? err.message : "Failed to resolve request.";
        showToast("error", msg);
      } finally {
        setResolvingId(null);
      }
    },
    [loadBoard, loadRequestsAndReview, loadRoomDetail, selectedRoomNumber, showToast],
  );

  return {
    summary,
    rooms,
    cleaners,
    guestRequests,
    reviewQueue,
    boardLoading,
    boardError,
    reviewLoading,
    selectedRoomNumber,
    roomDetail,
    detailLoading,
    detailError,
    actionPending,
    submittingRequest,
    resolvingId,
    toast,
    dismissToast: () => setToast(null),
    loadBoard,
    loadRoomDetail,
    openRoom,
    closeRoom,
    checkoutRoom,
    assignCleaner,
    completeTask,
    submitGuestRequest,
    resolveGuestRequest,
  };
}
