import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Header, type AppTab } from "./components/Header";
import { SummaryStrip } from "./components/SummaryStrip";
import { ToastBanner } from "./components/ToastBanner";
import { GuestRequestProcessor } from "./features/guest-requests/GuestRequestProcessor";
import { ReviewQueuePanel } from "./features/review-queue/ReviewQueuePanel";
import { BookingSyncPanel } from "./features/booking-sync/BookingSyncPanel";
import { RoomBoard } from "./features/rooms/RoomBoard";
import { RoomDetailDrawer } from "./features/rooms/RoomDetailDrawer";
import { PendingTasksDrawer } from "./features/tasks/PendingTasksDrawer";
import { useHousekeeping } from "./hooks/useHousekeeping";
import type { RoomStatus } from "./types/housekeeping";

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("board");
  const [statusFilter, setStatusFilter] = useState<RoomStatus | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const {
    summary,
    rooms,
    cleaners,
    tasks,
    guestRequests,
    reviewQueue,
    bookingEvents,
    boardLoading,
    boardError,
    tasksLoading,
    tasksError,
    pendingTasksOpen,
    reviewLoading,
    requestsError,
    eventsLoading,
    eventsError,
    submittingEvent,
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
    loadTasks,
    loadRequestsAndReview,
    loadBookingEvents,
    loadRoomDetail,
    openPendingTasks,
    closePendingTasks,
    openRoom,
    closeRoom,
    checkoutRoom,
    assignCleaner,
    completeTask,
    submitGuestRequest,
    resolveGuestRequest,
    sendBookingEvent,
    runBookingSequence,
  } = useHousekeeping();

  const reviewCount = summary?.review_queue_count ?? reviewQueue.length;

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827]">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onGoHome={() => {
          setActiveTab("board");
          setStatusFilter("all");
          setSearchQuery("");
        }}
        onFilterStatus={(status) => {
          setActiveTab("board");
          setStatusFilter(status);
        }}
        onOpenPendingTasks={openPendingTasks}
        onRefresh={() => void loadBoard()}
        summary={summary}
        reviewQueueCount={reviewCount}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <SummaryStrip
          summary={summary}
          loading={boardLoading}
          activeStatusFilter={statusFilter}
          onSelectStatusFilter={(nextFilter) => {
            setStatusFilter(nextFilter);
            setActiveTab("board");
          }}
          onOpenPendingTasks={openPendingTasks}
        />

        {activeTab === "board" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl sm:text-[28px] text-[#111827]">
                  Room Operations Board
                </h2>
                <p className="mt-0.5 text-sm text-[#4B5563]">
                  Select any room to check out guests, assign cleaners, or mark cleaning complete.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadBoard()}
                disabled={boardLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3.5 py-2 text-sm font-medium text-[#111827] hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${boardLoading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Refresh
              </button>
            </div>

            <RoomBoard
              rooms={rooms}
              loading={boardLoading}
              error={boardError}
              statusFilter={statusFilter}
              searchQuery={searchQuery}
              onChangeStatusFilter={setStatusFilter}
              onChangeSearchQuery={setSearchQuery}
              onRetry={() => void loadBoard()}
              onSelectRoom={openRoom}
            />
          </div>
        )}

        {activeTab === "guest-requests" && (
          <GuestRequestProcessor
            rooms={rooms}
            requests={guestRequests}
            loading={reviewLoading}
            error={requestsError}
            submitting={submittingRequest}
            onRetry={() => void loadRequestsAndReview()}
            onSubmit={submitGuestRequest}
            onOpenReviewQueue={() => setActiveTab("review-queue")}
            onOpenRoom={openRoom}
          />
        )}

        {activeTab === "review-queue" && (
          <ReviewQueuePanel
            items={reviewQueue}
            loading={reviewLoading}
            error={requestsError}
            resolvingId={resolvingId}
            onRetry={() => void loadRequestsAndReview()}
            onResolve={resolveGuestRequest}
            onOpenRoom={openRoom}
          />
        )}

        {activeTab === "booking-sync" && (
          <BookingSyncPanel
            rooms={rooms}
            events={bookingEvents}
            loading={eventsLoading}
            error={eventsError}
            submitting={submittingEvent}
            onRetry={() => void loadBookingEvents()}
            onSendEvent={sendBookingEvent}
            onRunSequence={runBookingSequence}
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

      <PendingTasksDrawer
        open={pendingTasksOpen}
        tasks={tasks}
        cleaners={cleaners}
        loading={tasksLoading}
        error={tasksError}
        actionPending={actionPending}
        onClose={closePendingTasks}
        onRetry={() => void loadTasks()}
        onOpenRoom={openRoom}
        onAssignCleaner={assignCleaner}
        onCompleteTask={completeTask}
      />

      <ToastBanner toast={toast} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
