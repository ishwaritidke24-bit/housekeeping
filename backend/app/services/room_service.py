from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.exceptions import ConflictError, NotFoundError
from app.models import Activity, GuestRequest, Room, Task
from app.models.enums import (
    GuestRequestStatus,
    RoomStatus,
    TaskPriority,
    TaskStatus,
    TaskType,
)
from app.schemas.common import BoardSummary
from app.schemas.room import CheckoutResponse, RoomBoardResponse, RoomDetailResponse
from app.services.serializers import (
    serialize_room_detail,
    serialize_room_summary,
    serialize_task,
    utc_now,
)


def _room_detail_query(room_number: str):
    return (
        select(Room)
        .where(Room.room_number == room_number)
        .options(
            selectinload(Room.tasks).selectinload(Task.assigned_cleaner),
            selectinload(Room.notes),
            selectinload(Room.activities),
        )
    )


def get_room_board(db: Session) -> RoomBoardResponse:
    rooms = list(
        db.scalars(
            select(Room)
            .options(selectinload(Room.tasks).selectinload(Task.assigned_cleaner))
            .order_by(Room.room_number.asc())
        ).all()
    )

    pending_tasks = db.scalar(
        select(func.count(Task.id)).where(Task.status != TaskStatus.COMPLETED)
    ) or 0

    review_queue_count = db.scalar(
        select(func.count(GuestRequest.id)).where(
            GuestRequest.processing_status.in_(
                [
                    GuestRequestStatus.PENDING,
                    GuestRequestStatus.NEEDS_REVIEW,
                    GuestRequestStatus.FAILED,
                ]
            )
        )
    ) or 0

    room_summaries = [serialize_room_summary(room) for room in rooms]
    summary = BoardSummary(
        total_rooms=len(room_summaries),
        occupied_rooms=sum(1 for r in room_summaries if r.status == RoomStatus.OCCUPIED),
        dirty_rooms=sum(1 for r in room_summaries if r.status == RoomStatus.DIRTY),
        ready_rooms=sum(1 for r in room_summaries if r.status == RoomStatus.READY),
        pending_tasks=pending_tasks,
        review_queue_count=review_queue_count,
    )
    return RoomBoardResponse(summary=summary, rooms=room_summaries)


def get_room_detail(db: Session, room_number: str) -> RoomDetailResponse:
    room = db.scalar(_room_detail_query(room_number))
    if room is None:
        raise NotFoundError(f"Room {room_number} was not found.")
    return serialize_room_detail(room)


def checkout_room(db: Session, room_number: str, actor: str = "Front Desk") -> CheckoutResponse:
    """Atomically check out an occupied room, create one cleaning task, and log activity."""
    room = db.scalar(select(Room).where(Room.room_number == room_number))
    if room is None:
        raise NotFoundError(f"Room {room_number} was not found.")

    if room.status != RoomStatus.OCCUPIED:
        raise ConflictError(
            f"Room {room_number} is currently '{room.status.value}' and cannot be checked out."
        )

    now = utc_now()
    previous_guest = room.guest_name or "Guest"

    try:
        # Conditional update guards against concurrent checkouts racing on the same occupied room.
        result = db.execute(
            update(Room)
            .where(Room.id == room.id, Room.status == RoomStatus.OCCUPIED)
            .values(
                status=RoomStatus.DIRTY,
                guest_name=None,
                check_in_at=None,
                expected_checkout_at=now,
                updated_at=now,
            )
        )
        if result.rowcount != 1:
            db.rollback()
            raise ConflictError(
                f"Room {room_number} was already checked out or is no longer occupied."
            )

        cleaning_task = Task(
            room_id=room.id,
            title=f"Turnover cleaning for Room {room_number}",
            description=f"Full post-checkout cleaning after {previous_guest} departed.",
            task_type=TaskType.ROOM_CLEANING,
            status=TaskStatus.OPEN,
            priority=TaskPriority.HIGH,
            created_at=now,
        )
        db.add(cleaning_task)
        db.flush()

        activity = Activity(
            room_id=room.id,
            task_id=cleaning_task.id,
            action="checkout_completed",
            description=(
                f"{previous_guest} checked out of Room {room_number}. "
                "Room marked dirty and turnover cleaning task created."
            ),
            actor=actor,
            created_at=now,
        )
        db.add(activity)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError(
            f"Room {room_number} already has an active room-cleaning task."
        ) from exc
    except Exception:
        db.rollback()
        raise

    db.expire_all()
    updated_room = db.scalar(_room_detail_query(room_number))
    assert updated_room is not None
    created_task = next(t for t in updated_room.tasks if t.id == cleaning_task.id)
    return CheckoutResponse(
        message=f"Room {room_number} checked out and cleaning task created.",
        room=serialize_room_detail(updated_room),
        created_task=serialize_task(created_task),
    )
