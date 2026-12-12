from enum import Enum


class RoomStatus(str, Enum):
    OCCUPIED = "occupied"
    DIRTY = "dirty"
    READY = "ready"


class CleanerAvailability(str, Enum):
    AVAILABLE = "available"
    BUSY = "busy"
    OFF_DUTY = "off_duty"


class TaskType(str, Enum):
    ROOM_CLEANING = "room_cleaning"
    GUEST_REQUEST = "guest_request"
    MAINTENANCE = "maintenance"


class TaskStatus(str, Enum):
    OPEN = "open"
    ASSIGNED = "assigned"
    COMPLETED = "completed"
    NEEDS_REVIEW = "needs_review"


class TaskPriority(str, Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    URGENT = "urgent"


class NoteSource(str, Enum):
    STAFF = "staff"
    AI_GUEST_REQUEST = "ai_guest_request"
    REVIEW_RESOLUTION = "review_resolution"


class GuestRequestStatus(str, Enum):
    PENDING = "pending"
    PROCESSED = "processed"
    NEEDS_REVIEW = "needs_review"
    FAILED = "failed"
    RESOLVED = "resolved"


class BookingEventType(str, Enum):
    CHECKOUT = "checkout"
    CHECKIN = "checkin"


class BookingEventStatus(str, Enum):
    APPLIED = "applied"
    IGNORED_STALE = "ignored_stale"
    DUPLICATE = "duplicate"
