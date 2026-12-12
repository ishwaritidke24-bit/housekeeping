from fastapi import APIRouter, Body, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.room import CheckoutResponse, RoomBoardResponse, RoomDetailResponse
from app.services import room_service

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


@router.get("", response_model=RoomBoardResponse)
def get_rooms(db: Session = Depends(get_db)) -> RoomBoardResponse:
    return room_service.get_room_board(db)


@router.get("/{room_number}", response_model=RoomDetailResponse)
def get_room_detail(room_number: str, db: Session = Depends(get_db)) -> RoomDetailResponse:
    return room_service.get_room_detail(db, room_number)


@router.post("/{room_number}/checkout", response_model=CheckoutResponse)
def checkout_room(
    room_number: str,
    actor: str = Body(default="Front Desk", embed=True),
    db: Session = Depends(get_db),
) -> CheckoutResponse:
    return room_service.checkout_room(db, room_number=room_number, actor=actor)
