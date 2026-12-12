from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import (
    Activity,
    Cleaner,
    CleanerAvailability,
    Note,
    NoteSource,
    Room,
    RoomStatus,
    Task,
    TaskPriority,
    TaskStatus,
    TaskType,
)


def seed_database(db: Session) -> None:
    """Idempotently seed cleaners, 10 rooms (101-110), and consistent initial tasks/notes."""
    now = datetime.now(timezone.utc)

    cleaners_data = [
        {"name": "Sofia Alvarez", "availability": CleanerAvailability.AVAILABLE},
        {"name": "Marcus Chen", "availability": CleanerAvailability.AVAILABLE},
        {"name": "Priya Nair", "availability": CleanerAvailability.BUSY},
        {"name": "Daniel Okafor", "availability": CleanerAvailability.AVAILABLE},
    ]

    cleaner_by_name: dict[str, Cleaner] = {}
    for item in cleaners_data:
        existing = db.scalar(select(Cleaner).where(Cleaner.name == item["name"]))
        if existing is None:
            existing = Cleaner(name=item["name"], availability=item["availability"])
            db.add(existing)
            db.flush()
        cleaner_by_name[item["name"]] = existing

    rooms_seed = [
        {
            "room_number": "101",
            "room_type": "Deluxe King",
            "status": RoomStatus.OCCUPIED,
            "guest_name": "Claire Bennett",
            "check_in_at": now - timedelta(days=2),
            "expected_checkout_at": now + timedelta(hours=4),
        },
        {
            "room_number": "102",
            "room_type": "Deluxe Queen",
            "status": RoomStatus.OCCUPIED,
            "guest_name": "Henrik Lindqvist",
            "check_in_at": now - timedelta(days=1),
            "expected_checkout_at": now + timedelta(days=1),
        },
        {
            "room_number": "103",
            "room_type": "Executive Suite",
            "status": RoomStatus.DIRTY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": None,
        },
        {
            "room_number": "104",
            "room_type": "Standard Double",
            "status": RoomStatus.DIRTY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": None,
        },
        {
            "room_number": "105",
            "room_type": "Junior Suite",
            "status": RoomStatus.OCCUPIED,
            "guest_name": "Amara Patel",
            "check_in_at": now - timedelta(days=3),
            "expected_checkout_at": now + timedelta(hours=6),
        },
        {
            "room_number": "106",
            "room_type": "Deluxe King",
            "status": RoomStatus.READY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": now + timedelta(hours=3),
        },
        {
            "room_number": "107",
            "room_type": "Standard Queen",
            "status": RoomStatus.DIRTY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": None,
        },
        {
            "room_number": "108",
            "room_type": "Garden Terrace King",
            "status": RoomStatus.OCCUPIED,
            "guest_name": "Thomas Vance",
            "check_in_at": now - timedelta(hours=18),
            "expected_checkout_at": now + timedelta(days=2),
        },
        {
            "room_number": "109",
            "room_type": "Executive Suite",
            "status": RoomStatus.READY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": now + timedelta(hours=5),
        },
        {
            "room_number": "110",
            "room_type": "Penthouse Suite",
            "status": RoomStatus.READY,
            "guest_name": None,
            "check_in_at": None,
            "expected_checkout_at": None,
        },
    ]

    newly_created_rooms: dict[str, Room] = {}
    for r in rooms_seed:
        existing_room = db.scalar(select(Room).where(Room.room_number == r["room_number"]))
        if existing_room is None:
            room = Room(
                room_number=r["room_number"],
                room_type=r["room_type"],
                status=r["status"],
                guest_name=r["guest_name"],
                check_in_at=r["check_in_at"],
                expected_checkout_at=r["expected_checkout_at"],
            )
            db.add(room)
            db.flush()
            newly_created_rooms[r["room_number"]] = room

    # Only seed operational tasks/notes/activities for freshly created rooms so restarts stay idempotent.
    if "101" in newly_created_rooms:
        r101 = newly_created_rooms["101"]
        t1 = Task(
            room_id=r101.id,
            title="Deliver hypoallergenic pillows",
            description="Guest requested two extra hypoallergenic pillows before evening.",
            task_type=TaskType.GUEST_REQUEST,
            status=TaskStatus.OPEN,
            priority=TaskPriority.NORMAL,
        )
        db.add(t1)
        db.add(
            Activity(
                room_id=r101.id,
                action="guest_checked_in",
                description="Guest Claire Bennett checked into Room 101.",
                actor="Front Desk",
                created_at=now - timedelta(days=2),
            )
        )

    if "102" in newly_created_rooms:
        r102 = newly_created_rooms["102"]
        db.add(
            Activity(
                room_id=r102.id,
                action="guest_checked_in",
                description="Guest Henrik Lindqvist checked into Room 102.",
                actor="Front Desk",
                created_at=now - timedelta(days=1),
            )
        )

    if "103" in newly_created_rooms:
        r103 = newly_created_rooms["103"]
        priya = cleaner_by_name["Priya Nair"]
        t103 = Task(
            room_id=r103.id,
            title="Turnover cleaning for Room 103",
            description="Full post-checkout room turnover, linen change, and bathroom sanitization.",
            task_type=TaskType.ROOM_CLEANING,
            status=TaskStatus.ASSIGNED,
            priority=TaskPriority.HIGH,
            assigned_cleaner_id=priya.id,
        )
        db.add(t103)
        db.flush()
        db.add(
            Activity(
                room_id=r103.id,
                task_id=t103.id,
                action="checkout_completed",
                description="Previous guest checked out; Room 103 marked dirty and assigned to Priya Nair.",
                actor="System",
                created_at=now - timedelta(hours=2),
            )
        )

    if "104" in newly_created_rooms:
        r104 = newly_created_rooms["104"]
        t104 = Task(
            room_id=r104.id,
            title="Turnover cleaning for Room 104",
            description="Full post-checkout room turnover and minibar restock check.",
            task_type=TaskType.ROOM_CLEANING,
            status=TaskStatus.OPEN,
            priority=TaskPriority.NORMAL,
        )
        db.add(t104)
        db.flush()
        db.add(
            Activity(
                room_id=r104.id,
                task_id=t104.id,
                action="checkout_completed",
                description="Previous guest checked out; Room 104 awaiting cleaner assignment.",
                actor="Front Desk",
                created_at=now - timedelta(hours=1),
            )
        )

    if "105" in newly_created_rooms:
        r105 = newly_created_rooms["105"]
        db.add(
            Note(
                room_id=r105.id,
                content="Late checkout approved until 14:00; guest prefers fragrance-free amenities.",
                source=NoteSource.STAFF,
            )
        )
        db.add(
            Activity(
                room_id=r105.id,
                action="note_added",
                description="Front desk added stay preference note for Room 105.",
                actor="Elena Vance",
                created_at=now - timedelta(hours=5),
            )
        )

    if "106" in newly_created_rooms:
        r106 = newly_created_rooms["106"]
        db.add(
            Activity(
                room_id=r106.id,
                action="room_ready",
                description="Morning inspection passed; Room 106 marked ready for arrival.",
                actor="Sofia Alvarez",
                created_at=now - timedelta(hours=3),
            )
        )

    if "107" in newly_created_rooms:
        r107 = newly_created_rooms["107"]
        marcus = cleaner_by_name["Marcus Chen"]
        t107 = Task(
            room_id=r107.id,
            title="Turnover cleaning for Room 107",
            description="Post-checkout turnover cleaning and window inspection.",
            task_type=TaskType.ROOM_CLEANING,
            status=TaskStatus.ASSIGNED,
            priority=TaskPriority.NORMAL,
            assigned_cleaner_id=marcus.id,
        )
        db.add(t107)
        db.flush()
        db.add(
            Activity(
                room_id=r107.id,
                task_id=t107.id,
                action="cleaner_assigned",
                description="Turnover cleaning assigned to Marcus Chen.",
                actor="Elena Vance",
                created_at=now - timedelta(minutes=45),
            )
        )

    if "108" in newly_created_rooms:
        r108 = newly_created_rooms["108"]
        db.add(
            Activity(
                room_id=r108.id,
                action="guest_checked_in",
                description="Guest Thomas Vance checked into Room 108.",
                actor="Front Desk",
                created_at=now - timedelta(hours=18),
            )
        )

    if "109" in newly_created_rooms:
        r109 = newly_created_rooms["109"]
        db.add(
            Activity(
                room_id=r109.id,
                action="room_ready",
                description="Suite refreshed and verified ready for VIP arrival.",
                actor="Daniel Okafor",
                created_at=now - timedelta(hours=4),
            )
        )

    if "110" in newly_created_rooms:
        r110 = newly_created_rooms["110"]
        db.add(
            Activity(
                room_id=r110.id,
                action="room_ready",
                description="Penthouse inspection completed; room ready.",
                actor="Sofia Alvarez",
                created_at=now - timedelta(hours=6),
            )
        )

    db.commit()
