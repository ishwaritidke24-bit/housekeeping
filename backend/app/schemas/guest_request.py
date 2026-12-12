from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import GuestRequestStatus, TaskPriority, TaskType
from app.schemas.room import NoteResponse, TaskResponse


class AIExtractedTask(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    category: Literal["guest_request", "maintenance"] = "guest_request"
    description: str = Field(..., min_length=2, max_length=1000)
    priority: Literal["low", "normal", "high", "urgent"] = "normal"


class AIExtractedNote(BaseModel):
    content: str = Field(..., min_length=2, max_length=1000)


class AIExtractionOutput(BaseModel):
    tasks: list[AIExtractedTask] = Field(default_factory=list)
    notes: list[AIExtractedNote] = Field(default_factory=list)
    needs_review: bool = False
    review_reason: str | None = None


class CreateGuestRequestPayload(BaseModel):
    room_number: str = Field(..., min_length=1, max_length=16)
    message: str = Field(..., min_length=1, max_length=2000)
    actor: str = Field(default="Front Desk", min_length=1, max_length=100)

    @field_validator("room_number", "message")
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned


class ManualTaskInput(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="", max_length=1000)
    task_type: TaskType = TaskType.GUEST_REQUEST
    priority: TaskPriority = TaskPriority.NORMAL

    @field_validator("task_type")
    @classmethod
    def disallow_invalid_manual_type(cls, value: TaskType) -> TaskType:
        return value


class ManualNoteInput(BaseModel):
    content: str = Field(..., min_length=2, max_length=1000)


class ResolveGuestRequestPayload(BaseModel):
    tasks: list[ManualTaskInput] = Field(default_factory=list)
    notes: list[ManualNoteInput] = Field(default_factory=list)
    resolution_note: str | None = Field(default=None, max_length=500)
    actor: str = Field(default="Elena Vance", min_length=1, max_length=100)


class GuestRequestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    room_id: int
    room_number: str
    original_message: str
    processing_status: GuestRequestStatus
    extracted_data: dict[str, Any] | None
    review_reason: str | None
    created_at: datetime
    updated_at: datetime
    created_tasks: list[TaskResponse] = Field(default_factory=list)
    created_notes: list[NoteResponse] = Field(default_factory=list)
