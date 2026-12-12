from datetime import datetime, timezone

from app.models import Activity, Cleaner, Note, Room, Task
from app.models.enums import TaskStatus, TaskType
from app.schemas.room import (
    ActivityResponse,
    CleanerResponse,
    NoteResponse,
    RoomDetailResponse,
    RoomSummaryResponse,
    TaskResponse,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def ensure_utc(dt: datetime | None) -> datetime | None:
    """Normalize naive datetimes (e.g. read back from SQLite) to UTC-aware datetimes."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def serialize_task(task: Task) -> TaskResponse:
    return TaskResponse(
        id=task.id,
        room_id=task.room_id,
        room_number=task.room.room_number,
        title=task.title,
        description=task.description,
        task_type=task.task_type,
        status=task.status,
        priority=task.priority,
        assigned_cleaner_id=task.assigned_cleaner_id,
        assigned_cleaner_name=task.assigned_cleaner.name if task.assigned_cleaner else None,
        created_at=ensure_utc(task.created_at),  # type: ignore[arg-type]
        completed_at=ensure_utc(task.completed_at),
    )


def serialize_note(note: Note) -> NoteResponse:
    return NoteResponse(
        id=note.id,
        room_id=note.room_id,
        content=note.content,
        source=note.source,
        created_at=ensure_utc(note.created_at),  # type: ignore[arg-type]
    )


def serialize_activity(activity: Activity) -> ActivityResponse:
    return ActivityResponse(
        id=activity.id,
        room_id=activity.room_id,
        task_id=activity.task_id,
        action=activity.action,
        description=activity.description,
        actor=activity.actor,
        created_at=ensure_utc(activity.created_at),  # type: ignore[arg-type]
    )


def _derive_room_cleaner_and_tasks(room: Room) -> tuple[Cleaner | None, int, int | None]:
    active_tasks = [t for t in room.tasks if t.status != TaskStatus.COMPLETED]
    active_cleaning = next(
        (t for t in active_tasks if t.task_type == TaskType.ROOM_CLEANING),
        None,
    )
    assigned_cleaner: Cleaner | None = None
    if active_cleaning and active_cleaning.assigned_cleaner:
        assigned_cleaner = active_cleaning.assigned_cleaner
    else:
        for task in active_tasks:
            if task.assigned_cleaner is not None:
                assigned_cleaner = task.assigned_cleaner
                break
    return assigned_cleaner, len(active_tasks), active_cleaning.id if active_cleaning else None


def serialize_room_summary(room: Room) -> RoomSummaryResponse:
    assigned_cleaner, pending_count, active_cleaning_id = _derive_room_cleaner_and_tasks(room)
    return RoomSummaryResponse(
        id=room.id,
        room_number=room.room_number,
        room_type=room.room_type,
        status=room.status,
        guest_name=room.guest_name,
        check_in_at=ensure_utc(room.check_in_at),
        expected_checkout_at=ensure_utc(room.expected_checkout_at),
        updated_at=ensure_utc(room.updated_at),  # type: ignore[arg-type]
        assigned_cleaner=CleanerResponse.model_validate(assigned_cleaner) if assigned_cleaner else None,
        pending_task_count=pending_count,
        active_cleaning_task_id=active_cleaning_id,
    )


def serialize_room_detail(room: Room) -> RoomDetailResponse:
    summary = serialize_room_summary(room)
    return RoomDetailResponse(
        **summary.model_dump(),
        tasks=[serialize_task(t) for t in room.tasks],
        notes=[serialize_note(n) for n in room.notes],
        activities=[serialize_activity(a) for a in room.activities],
    )
