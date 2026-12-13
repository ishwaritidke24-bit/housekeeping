from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.exceptions import NotFoundError
from app.models import Activity, BookingEvent, Room, Task
from app.models.enums import (
    BookingEventStatus,
    BookingEventType,
    RoomStatus,
    TaskPriority,
    TaskStatus,
    TaskType,
)
from app.schemas.event import (
    BookingEventPayload,
    BookingEventRecordResponse,
    BookingEventResponse,
)
from app.services.serializers import ensure_utc, utc_now


def list_booking_events(db: Session) -> list[BookingEventRecordResponse]:
    events = list(
        db.scalars(
            select(BookingEvent)
            .options(selectinload(BookingEvent.room))
            .order_by(BookingEvent.received_at.desc())
        ).all()
    )
    return [
        BookingEventRecordResponse(
            event_id=e.event_id,
            room_number=e.room.room_number,
            event_type=e.event_type.value,
            occurred_at=ensure_utc(e.occurred_at),  # type: ignore[arg-type]
            received_at=ensure_utc(e.received_at),  # type: ignore[arg-type]
            status=e.status,
        )
        for e in events
    ]


def process_booking_event(db: Session, payload: BookingEventPayload) -> BookingEventResponse:
    """Idempotently process PMS checkout/checkin events, ignoring duplicates and stale events."""
    room = db.scalar(select(Room).where(Room.room_number == payload.room))
    if room is None:
        raise NotFoundError(f"Room {payload.room} was not found.")

    occurred_at = ensure_utc(payload.occurred_at)
    assert occurred_at is not None
    event_type = BookingEventType(payload.type)

    existing_event = db.scalar(
        select(BookingEvent).where(BookingEvent.event_id == payload.event_id)
    )
    if existing_event is not None:
        return BookingEventResponse(
            event_id=payload.event_id,
            room_number=room.room_number,
            event_type=event_type.value,
            occurred_at=occurred_at,
            status=BookingEventStatus.DUPLICATE,
            message=f"Duplicate event '{payload.event_id}' ignored.",
        )

    now = utc_now()
    last_event_at = ensure_utc(room.last_event_at)

    try:
        if last_event_at is not None and occurred_at < last_event_at:
            stale_event = BookingEvent(
                event_id=payload.event_id,
                room_id=room.id,
                event_type=event_type,
                occurred_at=occurred_at,
                received_at=now,
                status=BookingEventStatus.IGNORED_STALE,
            )
            db.add(stale_event)
            db.add(
                Activity(
                    room_id=room.id,
                    action="booking_event_ignored_stale",
                    description=(
                        f"Ignored stale {event_type.value} event '{payload.event_id}' "
                        f"({occurred_at.isoformat()}) older than latest event "
                        f"({last_event_at.isoformat()})."
                    ),
                    actor="PMS Sync",
                    created_at=now,
                )
            )
            db.commit()
            return BookingEventResponse(
                event_id=payload.event_id,
                room_number=room.room_number,
                event_type=event_type.value,
                occurred_at=occurred_at,
                status=BookingEventStatus.IGNORED_STALE,
                message=(
                    f"Stale {event_type.value} event '{payload.event_id}' ignored because "
                    f"a newer event was already applied to Room {room.room_number}."
                ),
            )

        event_record = BookingEvent(
            event_id=payload.event_id,
            room_id=room.id,
            event_type=event_type,
            occurred_at=occurred_at,
            received_at=now,
            status=BookingEventStatus.APPLIED,
        )
        db.add(event_record)

        room.last_event_at = occurred_at
        room.updated_at = now

        if event_type == BookingEventType.CHECKOUT:
            previous_guest = room.guest_name or "Guest"
            room.status = RoomStatus.DIRTY
            room.guest_name = None
            room.check_in_at = None
            room.expected_checkout_at = occurred_at

            active_cleaning = db.scalar(
                select(Task).where(
                    Task.room_id == room.id,
                    Task.task_type == TaskType.ROOM_CLEANING,
                    Task.status != TaskStatus.COMPLETED,
                )
            )
            task_id: int | None = None
            if active_cleaning is None:
                cleaning_task = Task(
                    room_id=room.id,
                    title=f"Turnover cleaning for Room {room.room_number}",
                    description=f"Post-checkout turnover cleaning after {previous_guest} departed.",
                    task_type=TaskType.ROOM_CLEANING,
                    status=TaskStatus.OPEN,
                    priority=TaskPriority.HIGH,
                    created_at=now,
                )
                db.add(cleaning_task)
                db.flush()
                task_id = cleaning_task.id

            db.add(
                Activity(
                    room_id=room.id,
                    task_id=task_id,
                    action="booking_event_checkout",
                    description=(
                        f"Applied PMS checkout event '{payload.event_id}' for Room {room.room_number}."
                    ),
                    actor="PMS Sync",
                    created_at=now,
                )
            )
        else:
            room.status = RoomStatus.OCCUPIED
            room.guest_name = payload.guest_name or room.guest_name or "Arriving Guest"
            room.check_in_at = occurred_at
            db.add(
                Activity(
                    room_id=room.id,
                    action="booking_event_checkin",
                    description=(
                        f"Applied PMS check-in event '{payload.event_id}' for Room {room.room_number}."
                    ),
                    actor="PMS Sync",
                    created_at=now,
                )
            )

        db.commit()
    except IntegrityError:
        db.rollback()
        return BookingEventResponse(
            event_id=payload.event_id,
            room_number=room.room_number,
            event_type=event_type.value,
            occurred_at=occurred_at,
            status=BookingEventStatus.DUPLICATE,
            message=f"Duplicate event '{payload.event_id}' ignored.",
        )
    except Exception:
        db.rollback()
        raise

    return BookingEventResponse(
        event_id=payload.event_id,
        room_number=room.room_number,
        event_type=event_type.value,
        occurred_at=occurred_at,
        status=BookingEventStatus.APPLIED,
        message=f"Applied {event_type.value} event '{payload.event_id}' to Room {room.room_number}.",
    )
