import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Header, type AppTab } from "./components/Header";
import { SummaryStrip } from "./components/SummaryStrip";
import { ToastBanner } from "./components/ToastBanner";
import { GuestRequestProcessor } from "./features/guest-requests/GuestRequestProcessor";
import { ReviewQueuePanel } from "./features/review-queue/ReviewQueuePanel";
import { RoomBoard } from "./features/rooms/RoomBoard";
import { RoomDetailDrawer } from "./features/rooms/RoomDetailDrawer";
import { useHousekeeping } from "./hooks/useHousekeeping";

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("board");
  const {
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
    dismissToast,
    loadBoard,
    loadRoomDetail,
    openRoom,
    closeRoom,
    checkoutRoom,
    assignCleaner,
    completeTask,
    submitGuestRequest,
    resolveGuestRequest,
  } = useHousekeeping();

  const reviewCount = summary?.review_queue_count ?? reviewQueue.length;

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827]">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        reviewQueueCount={reviewCount}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <SummaryStrip summary={summary} loading={boardLoading} />

        {activeTab === "board" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl text-[#111827]">Room Operations Board</h2>
                <p className="text-xs text-[#4B5563]">
                  Click any room to check out guests, assign cleaners, or complete turnover tasks.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadBoard()}
                disabled={boardLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${boardLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            <RoomBoard
              rooms={rooms}
              loading={boardLoading}
              error={boardError}
              onRetry={() => void loadBoard()}
              onSelectRoom={openRoom}
            />
          </div>
        )}

        {activeTab === "guest-requests" && (
          <GuestRequestProcessor
            rooms={rooms}
            requests={guestRequests}
            submitting={submittingRequest}
            onSubmit={submitGuestRequest}
            onOpenReviewQueue={() => setActiveTab("review-queue")}
            onOpenRoom={openRoom}
          />
        )}

        {activeTab === "review-queue" && (
          <ReviewQueuePanel
            items={reviewQueue}
            loading={reviewLoading}
            resolvingId={resolvingId}
            onResolve={resolveGuestRequest}
            onOpenRoom={openRoom}
          />
        )}
      </main>

      <RoomDetailDrawer
        roomNumber={selectedRoomNumber}
        detail={roomDetail}
        cleaners={cleaners}
        loading={detailLoading}
        error={detailError}
        actionPending={actionPending}
        onClose={closeRoom}
        onRetry={() => {
          if (selectedRoomNumber) void loadRoomDetail(selectedRoomNumber);
        }}
        onCheckout={checkoutRoom}
        onAssignCleaner={assignCleaner}
        onCompleteTask={completeTask}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
