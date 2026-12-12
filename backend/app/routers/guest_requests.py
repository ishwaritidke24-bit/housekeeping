from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.guest_request import (
    CreateGuestRequestPayload,
    GuestRequestResponse,
    ResolveGuestRequestPayload,
)
from app.services import guest_request_service

router = APIRouter(prefix="/api/guest-requests", tags=["guest-requests"])


@router.post("", response_model=GuestRequestResponse, status_code=status.HTTP_201_CREATED)
def create_guest_request(
    payload: CreateGuestRequestPayload,
    db: Session = Depends(get_db),
) -> GuestRequestResponse:
    return guest_request_service.submit_guest_request(db, payload)


@router.get("", response_model=list[GuestRequestResponse])
def get_guest_requests(db: Session = Depends(get_db)) -> list[GuestRequestResponse]:
    return guest_request_service.list_guest_requests(db)


@router.get("/review", response_model=list[GuestRequestResponse])
def get_review_queue(db: Session = Depends(get_db)) -> list[GuestRequestResponse]:
    return guest_request_service.list_review_queue(db)


@router.post("/{request_id}/resolve", response_model=GuestRequestResponse)
def resolve_guest_request(
    request_id: int,
    payload: ResolveGuestRequestPayload,
    db: Session = Depends(get_db),
) -> GuestRequestResponse:
    return guest_request_service.resolve_guest_request(db, request_id=request_id, payload=payload)
