from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.enums import (
    BookingEventStatus,
    BookingEventType,
    CleanerAvailability,
    GuestRequestStatus,
    NoteSource,
    RoomStatus,
    TaskPriority,
    TaskStatus,
    TaskType,
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _enum_values(enum_cls: type) -> list[str]:
    return [member.value for member in enum_cls]


class Room(Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_number: Mapped[str] = mapped_column(String(16), unique=True, nullable=False, index=True)
    room_type: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[RoomStatus] = mapped_column(
        SqlEnum(RoomStatus, values_callable=_enum_values, name="room_status_enum"),
        nullable=False,
        default=RoomStatus.READY,
        index=True,
    )
    guest_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    check_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expected_checkout_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_event_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    tasks: Mapped[list["Task"]] = relationship(
        "Task", back_populates="room", cascade="all, delete-orphan", order_by="Task.created_at.desc()"
    )
    notes: Mapped[list["Note"]] = relationship(
        "Note", back_populates="room", cascade="all, delete-orphan", order_by="Note.created_at.desc()"
    )
    guest_requests: Mapped[list["GuestRequest"]] = relationship(
        "GuestRequest", back_populates="room", cascade="all, delete-orphan", order_by="GuestRequest.created_at.desc()"
    )
    activities: Mapped[list["Activity"]] = relationship(
        "Activity", back_populates="room", cascade="all, delete-orphan", order_by="Activity.created_at.desc()"
    )
    booking_events: Mapped[list["BookingEvent"]] = relationship(
        "BookingEvent", back_populates="room", cascade="all, delete-orphan"
    )


class Cleaner(Base):
    __tablename__ = "cleaners"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    availability: Mapped[CleanerAvailability] = mapped_column(
        SqlEnum(CleanerAvailability, values_callable=_enum_values, name="cleaner_availability_enum"),
        nullable=False,
        default=CleanerAvailability.AVAILABLE,
    )

    tasks: Mapped[list["Task"]] = relationship("Task", back_populates="assigned_cleaner")


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_room_status", "room_id", "status"),
        Index("ix_tasks_room_type_status", "room_id", "task_type", "status"),
        Index(
            "uq_active_room_cleaning_per_room",
            "room_id",
            unique=True,
            sqlite_where=text("task_type = 'room_cleaning' AND status != 'completed'"),
            postgresql_where=text("task_type = 'room_cleaning' AND status != 'completed'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    task_type: Mapped[TaskType] = mapped_column(
        SqlEnum(TaskType, values_callable=_enum_values, name="task_type_enum"),
        nullable=False,
    )
    status: Mapped[TaskStatus] = mapped_column(
        SqlEnum(TaskStatus, values_callable=_enum_values, name="task_status_enum"),
        nullable=False,
        default=TaskStatus.OPEN,
        index=True,
    )
    priority: Mapped[TaskPriority] = mapped_column(
        SqlEnum(TaskPriority, values_callable=_enum_values, name="task_priority_enum"),
        nullable=False,
        default=TaskPriority.NORMAL,
    )
    assigned_cleaner_id: Mapped[int | None] = mapped_column(
        ForeignKey("cleaners.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    room: Mapped["Room"] = relationship("Room", back_populates="tasks")
    assigned_cleaner: Mapped["Cleaner | None"] = relationship("Cleaner", back_populates="tasks")
    activities: Mapped[list["Activity"]] = relationship("Activity", back_populates="task")


class Note(Base):
    __tablename__ = "notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source: Mapped[NoteSource] = mapped_column(
        SqlEnum(NoteSource, values_callable=_enum_values, name="note_source_enum"),
        nullable=False,
        default=NoteSource.STAFF,
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)

    room: Mapped["Room"] = relationship("Room", back_populates="notes")


class GuestRequest(Base):
    __tablename__ = "guest_requests"
    __table_args__ = (Index("ix_guest_requests_status", "processing_status"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    original_message: Mapped[str] = mapped_column(Text, nullable=False)
    processing_status: Mapped[GuestRequestStatus] = mapped_column(
        SqlEnum(GuestRequestStatus, values_callable=_enum_values, name="guest_request_status_enum"),
        nullable=False,
        default=GuestRequestStatus.NEEDS_REVIEW,
    )
    extracted_data: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    review_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    room: Mapped["Room"] = relationship("Room", back_populates="guest_requests")


class Activity(Base):
    __tablename__ = "activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    task_id: Mapped[int | None] = mapped_column(ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    actor: Mapped[str] = mapped_column(String(100), nullable=False, default="Front Desk")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    room: Mapped["Room"] = relationship("Room", back_populates="activities")
    task: Mapped["Task | None"] = relationship("Task", back_populates="activities")


class BookingEvent(Base):
    __tablename__ = "booking_events"

    event_id: Mapped[str] = mapped_column(String(120), primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id", ondelete="CASCADE"), nullable=False, index=True)
    event_type: Mapped[BookingEventType] = mapped_column(
        SqlEnum(BookingEventType, values_callable=_enum_values, name="booking_event_type_enum"),
        nullable=False,
    )
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    status: Mapped[BookingEventStatus] = mapped_column(
        SqlEnum(BookingEventStatus, values_callable=_enum_values, name="booking_event_status_enum"),
        nullable=False,
        default=BookingEventStatus.APPLIED,
    )

    room: Mapped["Room"] = relationship("Room", back_populates="booking_events")
