from datetime import datetime
from pydantic import BaseModel, ConfigDict

from app.models.enums import (
    CleanerAvailability,
    NoteSource,
    RoomStatus,
    TaskPriority,
    TaskStatus,
    TaskType,
)
from app.schemas.common import BoardSummary


class CleanerResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    availability: CleanerAvailability


class NoteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    content: str
    source: NoteSource
    created_at: datetime


class ActivityResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    task_id: int | None
    action: str
    description: str
    actor: str
    created_at: datetime


class TaskResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    room_number: str
    title: str
    description: str
    task_type: TaskType
    status: TaskStatus
    priority: TaskPriority
    assigned_cleaner_id: int | None
    assigned_cleaner_name: str | None = None
    created_at: datetime
    completed_at: datetime | None


class RoomSummaryResponse(BaseModel):
    id: int
    room_number: str
    room_type: str
    status: RoomStatus
    guest_name: str | None
    check_in_at: datetime | None
    expected_checkout_at: datetime | None
    updated_at: datetime
    assigned_cleaner: CleanerResponse | None = None
    pending_task_count: int = 0
    active_cleaning_task_id: int | None = None


class RoomDetailResponse(RoomSummaryResponse):
    tasks: list[TaskResponse]
    notes: list[NoteResponse]
    activities: list[ActivityResponse]


class RoomBoardResponse(BaseModel):
    summary: BoardSummary
    rooms: list[RoomSummaryResponse]


class CheckoutResponse(BaseModel):
    message: str
    room: RoomDetailResponse
    created_task: TaskResponse
