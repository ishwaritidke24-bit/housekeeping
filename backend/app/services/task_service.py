from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.exceptions import ConflictError, NotFoundError
from app.models import Activity, Cleaner, Room, Task
from app.models.enums import CleanerAvailability, RoomStatus, TaskStatus, TaskType
from app.schemas.room import CleanerResponse, TaskResponse
from app.schemas.task import TaskActionResponse
from app.services.serializers import serialize_room_summary, serialize_task, utc_now


def list_cleaners(db: Session) -> list[CleanerResponse]:
    cleaners = list(db.scalars(select(Cleaner).order_by(Cleaner.id.asc())).all())
    return [CleanerResponse.model_validate(c) for c in cleaners]


def list_tasks(
    db: Session,
    status: TaskStatus | None = None,
    room_number: str | None = None,
) -> list[TaskResponse]:
    stmt = (
        select(Task)
        .join(Task.room)
        .options(selectinload(Task.room), selectinload(Task.assigned_cleaner))
        .order_by(Task.created_at.desc(), Task.id.desc())
    )
    if status is not None:
        stmt = stmt.where(Task.status == status)
    if room_number is not None:
        stmt = stmt.where(Room.room_number == room_number)

    tasks = list(db.scalars(stmt).all())
    return [serialize_task(t) for t in tasks]


def assign_cleaner(
    db: Session,
    task_id: int,
    cleaner_id: int,
    actor: str = "Elena Vance",
) -> TaskActionResponse:
    task = db.scalar(
        select(Task)
        .where(Task.id == task_id)
        .options(
            selectinload(Task.room).selectinload(Room.tasks).selectinload(Task.assigned_cleaner),
            selectinload(Task.assigned_cleaner),
        )
    )
    if task is None:
        raise NotFoundError(f"Task {task_id} was not found.")

    if task.status == TaskStatus.COMPLETED:
        raise ConflictError(f"Task {task_id} is already completed and cannot be reassigned.")

    cleaner = db.scalar(select(Cleaner).where(Cleaner.id == cleaner_id))
    if cleaner is None:
        raise NotFoundError(f"Cleaner {cleaner_id} was not found.")

    if cleaner.availability == CleanerAvailability.OFF_DUTY:
        raise ConflictError(f"Cleaner {cleaner.name} is currently off duty.")

    now = utc_now()
    try:
        task.assigned_cleaner_id = cleaner.id
        task.status = TaskStatus.ASSIGNED
        db.add(
            Activity(
                room_id=task.room_id,
                task_id=task.id,
                action="cleaner_assigned",
                description=f"Assigned '{task.title}' to {cleaner.name}.",
                actor=actor,
                created_at=now,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.expire_all()
    refreshed_task = db.scalar(
        select(Task)
        .where(Task.id == task_id)
        .options(
            selectinload(Task.room).selectinload(Room.tasks).selectinload(Task.assigned_cleaner),
            selectinload(Task.assigned_cleaner),
        )
    )
    assert refreshed_task is not None
    return TaskActionResponse(
        message=f"Assigned {cleaner.name} to '{refreshed_task.title}'.",
        task=serialize_task(refreshed_task),
        room=serialize_room_summary(refreshed_task.room),
        room_status_changed=False,
    )


def complete_task(
    db: Session,
    task_id: int,
    actor: str = "Housekeeping Staff",
) -> TaskActionResponse:
    task = db.scalar(
        select(Task)
        .where(Task.id == task_id)
        .options(selectinload(Task.room), selectinload(Task.assigned_cleaner))
    )
    if task is None:
        raise NotFoundError(f"Task {task_id} was not found.")

    if task.status == TaskStatus.COMPLETED:
        raise ConflictError(f"Task {task_id} is already completed.")

    now = utc_now()
    room_status_changed = False
    room_number = task.room.room_number

    try:
        # Conditional update guarantees a task cannot be completed twice concurrently.
        result = db.execute(
            update(Task)
            .where(Task.id == task_id, Task.status != TaskStatus.COMPLETED)
            .values(status=TaskStatus.COMPLETED, completed_at=now)
        )
        if result.rowcount != 1:
            db.rollback()
            raise ConflictError(f"Task {task_id} was already completed.")

        # Task isolation: ONLY room_cleaning completion transitions a dirty room to ready.
        if task.task_type == TaskType.ROOM_CLEANING and task.room.status == RoomStatus.DIRTY:
            room_update = db.execute(
                update(Room)
                .where(Room.id == task.room_id, Room.status == RoomStatus.DIRTY)
                .values(status=RoomStatus.READY, updated_at=now)
            )
            room_status_changed = room_update.rowcount == 1

        description = (
            f"Completed '{task.title}'. Room {room_number} is now ready for guests."
            if room_status_changed
            else f"Completed '{task.title}'."
        )
        db.add(
            Activity(
                room_id=task.room_id,
                task_id=task.id,
                action="task_completed",
                description=description,
                actor=actor,
                created_at=now,
            )
        )
        db.commit()
    except ConflictError:
        raise
    except Exception:
        db.rollback()
        raise

    db.expire_all()
    refreshed_task = db.scalar(
        select(Task)
        .where(Task.id == task_id)
        .options(
            selectinload(Task.room).selectinload(Room.tasks).selectinload(Task.assigned_cleaner),
            selectinload(Task.assigned_cleaner),
        )
    )
    assert refreshed_task is not None
    return TaskActionResponse(
        message=(
            f"Cleaning completed. Room {room_number} is now ready."
            if room_status_changed
            else f"Task '{refreshed_task.title}' marked completed."
        ),
        task=serialize_task(refreshed_task),
        room=serialize_room_summary(refreshed_task.room),
        room_status_changed=room_status_changed,
    )
