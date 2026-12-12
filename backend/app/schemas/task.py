from pydantic import BaseModel, Field

from app.schemas.room import RoomSummaryResponse, TaskResponse


class AssignCleanerRequest(BaseModel):
    cleaner_id: int = Field(..., gt=0)
    actor: str = Field(default="Elena Vance", min_length=1, max_length=100)


class CompleteTaskRequest(BaseModel):
    actor: str = Field(default="Housekeeping Staff", min_length=1, max_length=100)


class TaskActionResponse(BaseModel):
    message: str
    task: TaskResponse
    room: RoomSummaryResponse
    room_status_changed: bool
