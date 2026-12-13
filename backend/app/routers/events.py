from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.event import (
    BookingEventPayload,
    BookingEventRecordResponse,
    BookingEventResponse,
)
from app.services import event_service

router = APIRouter(prefix="/api/events", tags=["events"])


@router.get("", response_model=list[BookingEventRecordResponse])
def get_booking_events(db: Session = Depends(get_db)) -> list[BookingEventRecordResponse]:
    return event_service.list_booking_events(db)


@router.post("", response_model=BookingEventResponse)
def ingest_booking_event(
    payload: BookingEventPayload,
    db: Session = Depends(get_db),
) -> BookingEventResponse:
    return event_service.process_booking_event(db, payload)
