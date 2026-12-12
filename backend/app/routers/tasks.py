from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.enums import TaskStatus
from app.schemas.room import CleanerResponse, TaskResponse
from app.schemas.task import AssignCleanerRequest, CompleteTaskRequest, TaskActionResponse
from app.services import task_service

cleaners_router = APIRouter(prefix="/api/cleaners", tags=["cleaners"])
tasks_router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@cleaners_router.get("", response_model=list[CleanerResponse])
def get_cleaners(db: Session = Depends(get_db)) -> list[CleanerResponse]:
    return task_service.list_cleaners(db)


@tasks_router.get("", response_model=list[TaskResponse])
def get_tasks(
    status: TaskStatus | None = Query(default=None),
    room_number: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[TaskResponse]:
    return task_service.list_tasks(db, status=status, room_number=room_number)


@tasks_router.post("/{task_id}/assign", response_model=TaskActionResponse)
def assign_cleaner(
    task_id: int,
    payload: AssignCleanerRequest,
    db: Session = Depends(get_db),
) -> TaskActionResponse:
    return task_service.assign_cleaner(
        db,
        task_id=task_id,
        cleaner_id=payload.cleaner_id,
        actor=payload.actor,
    )


@tasks_router.post("/{task_id}/complete", response_model=TaskActionResponse)
def complete_task(
    task_id: int,
    payload: CompleteTaskRequest | None = None,
    db: Session = Depends(get_db),
) -> TaskActionResponse:
    actor = payload.actor if payload is not None else "Housekeeping Staff"
    return task_service.complete_task(db, task_id=task_id, actor=actor)
