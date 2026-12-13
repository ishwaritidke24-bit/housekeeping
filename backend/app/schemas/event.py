from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import BookingEventStatus


class BookingEventPayload(BaseModel):
    event_id: str = Field(..., min_length=1, max_length=120)
    type: Literal["checkout", "checkin"]
    room: str = Field(..., min_length=1, max_length=16)
    occurred_at: datetime
    guest_name: str | None = Field(default=None, max_length=120)


class BookingEventResponse(BaseModel):
    event_id: str
    room_number: str
    event_type: str
    occurred_at: datetime
    status: BookingEventStatus
    message: str


class BookingEventRecordResponse(BaseModel):
    event_id: str
    room_number: str
    event_type: str
    occurred_at: datetime
    received_at: datetime
    status: BookingEventStatus
