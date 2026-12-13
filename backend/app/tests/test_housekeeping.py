from concurrent.futures import ThreadPoolExecutor

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Cleaner, GuestRequest, Note, Room, Task
from app.models.enums import GuestRequestStatus, RoomStatus, TaskStatus, TaskType
from app.schemas.guest_request import AIExtractedNote, AIExtractedTask, AIExtractionOutput
from app.seed import seed_database
from app.services.ai_service import AIServiceError


def test_seed_ten_rooms_and_idempotent(client, db_session_factory):
    response = client.get("/api/rooms")
    assert response.status_code == 200
    data = response.json()

    assert data["summary"]["total_rooms"] == 10
    room_numbers = [r["room_number"] for r in data["rooms"]]
    assert len(room_numbers) == 10
    assert "101" in room_numbers
    assert "102" in room_numbers
    assert "103" in room_numbers

    # Re-running seed_database must not duplicate rooms, cleaners, or tasks.
    with db_session_factory() as db:
        initial_task_count = len(db.scalars(select(Task)).all())
        initial_cleaner_count = len(db.scalars(select(Cleaner)).all())
        seed_database(db)
        assert len(db.scalars(select(Room)).all()) == 10
        assert len(db.scalars(select(Cleaner)).all()) == initial_cleaner_count
        assert len(db.scalars(select(Task)).all()) == initial_task_count


def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"


def test_checkout_workflow_and_no_duplicate_tasks(client):
    # Room 101 starts occupied
    detail_before = client.get("/api/rooms/101")
    assert detail_before.status_code == 200
    assert detail_before.json()["status"] == "occupied"

    # Check out room 101 -> becomes dirty + creates exactly 1 room_cleaning task
    checkout_resp = client.post("/api/rooms/101/checkout", json={"actor": "Front Desk"})
    assert checkout_resp.status_code == 200
    checkout_data = checkout_resp.json()
    assert checkout_data["room"]["status"] == "dirty"
    cleaning_task = checkout_data["created_task"]
    assert cleaning_task["task_type"] == "room_cleaning"
    assert cleaning_task["status"] == "open"

    # Repeated checkout must fail cleanly and NOT create a duplicate cleaning task
    repeat_resp = client.post("/api/rooms/101/checkout", json={"actor": "Front Desk"})
    assert repeat_resp.status_code == 409

    detail_after = client.get("/api/rooms/101").json()
    cleaning_tasks = [t for t in detail_after["tasks"] if t["task_type"] == "room_cleaning"]
    assert len(cleaning_tasks) == 1
    assert any(a["action"] == "checkout_completed" for a in detail_after["activities"])


def test_concurrent_checkout_creates_single_cleaning_task(client):
    # Room 108 starts occupied; fire two concurrent checkout requests
    def do_checkout():
        return client.post("/api/rooms/108/checkout", json={"actor": "Front Desk"})

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(do_checkout), pool.submit(do_checkout)]
        responses = [f.result() for f in futures]

    status_codes = sorted(r.status_code for r in responses)
    assert status_codes == [200, 409]

    room_detail = client.get("/api/rooms/108").json()
    assert room_detail["status"] == "dirty"
    cleaning_tasks = [t for t in room_detail["tasks"] if t["task_type"] == "room_cleaning"]
    assert len(cleaning_tasks) == 1


def test_assign_cleaner_and_complete_cleaning_makes_room_ready(client):
    # Room 102 is occupied -> checkout -> assign cleaner -> complete cleaning
    checkout = client.post("/api/rooms/102/checkout", json={"actor": "Front Desk"})
    assert checkout.status_code == 200
    task_id = checkout.json()["created_task"]["id"]

    cleaners = client.get("/api/cleaners").json()
    assert len(cleaners) >= 1
    cleaner_id = cleaners[0]["id"]

    assign_resp = client.post(
        f"/api/tasks/{task_id}/assign",
        json={"cleaner_id": cleaner_id, "actor": "Elena Vance"},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["task"]["status"] == "assigned"
    assert assign_resp.json()["task"]["assigned_cleaner_id"] == cleaner_id

    complete_resp = client.post(
        f"/api/tasks/{task_id}/complete",
        json={"actor": cleaners[0]["name"]},
    )
    assert complete_resp.status_code == 200
    assert complete_resp.json()["task"]["status"] == "completed"
    assert complete_resp.json()["room"]["status"] == "ready"
    assert complete_resp.json()["room_status_changed"] is True

    # Completing an already completed task must return 409
    repeat_complete = client.post(f"/api/tasks/{task_id}/complete")
    assert repeat_complete.status_code == 409


def test_completing_non_cleaning_task_does_not_change_room_status(client, db_session_factory):
    # Add a guest_request task on dirty room 104 and complete it
    with db_session_factory() as db:
        room_104 = db.scalar(select(Room).where(Room.room_number == "104"))
        assert room_104 is not None
        assert room_104.status == RoomStatus.DIRTY
        towel_task = Task(
            room_id=room_104.id,
            title="Deliver extra towels",
            description="Deliver two extra towels",
            task_type=TaskType.GUEST_REQUEST,
            status=TaskStatus.OPEN,
        )
        db.add(towel_task)
        db.commit()
        towel_task_id = towel_task.id

    complete_resp = client.post(f"/api/tasks/{towel_task_id}/complete")
    assert complete_resp.status_code == 200
    assert complete_resp.json()["task"]["status"] == "completed"
    assert complete_resp.json()["room_status_changed"] is False
    assert complete_resp.json()["room"]["status"] == "dirty"


def test_invalid_room_transitions_and_missing_resources(client):
    # Checkout dirty room 103 -> 409
    assert client.post("/api/rooms/103/checkout").status_code == 409
    # Checkout ready room 106 -> 409
    assert client.post("/api/rooms/106/checkout").status_code == 409
    # Unknown room -> 404
    assert client.get("/api/rooms/999").status_code == 404
    assert client.post("/api/rooms/999/checkout").status_code == 404
    # Missing task or cleaner -> 404
    assert client.post("/api/tasks/99999/complete").status_code == 404
    assert (
        client.post("/api/tasks/99999/assign", json={"cleaner_id": 1}).status_code == 404
    )
    tasks = client.get("/api/tasks").json()
    open_task_id = next(t["id"] for t in tasks if t["status"] != "completed")
    assert (
        client.post(f"/api/tasks/{open_task_id}/assign", json={"cleaner_id": 99999}).status_code
        == 404
    )


def test_valid_ai_extraction_creates_tasks_and_notes(client, monkeypatch):
    mocked_output = AIExtractionOutput(
        tasks=[
            AIExtractedTask(
                title="Deliver extra towels",
                category="guest_request",
                description="Deliver two extra towels to Room 101.",
                priority="normal",
            )
        ],
        notes=[AIExtractedNote(content="Do not clean the room today.")],
        needs_review=False,
        review_reason=None,
    )

    monkeypatch.setattr(
        "app.services.guest_request_service.interpret_guest_message",
        lambda room_number, message: mocked_output,
    )

    resp = client.post(
        "/api/guest-requests",
        json={
            "room_number": "101",
            "message": "I need two extra towels, and please skip cleaning today.",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["processing_status"] == "processed"
    assert len(data["created_tasks"]) == 1
    assert data["created_tasks"][0]["title"] == "Deliver extra towels"
    assert data["created_tasks"][0]["task_type"] == "guest_request"
    assert len(data["created_notes"]) == 1
    assert data["created_notes"][0]["content"] == "Do not clean the room today."

    # Verify persisted on room detail
    room_detail = client.get("/api/rooms/101").json()
    assert any(n["content"] == "Do not clean the room today." for n in room_detail["notes"])
    assert any(t["title"] == "Deliver extra towels" for t in room_detail["tasks"])


def test_unclear_ai_response_routes_to_review_and_manual_resolution(client, monkeypatch):
    monkeypatch.setattr(
        "app.services.guest_request_service.interpret_guest_message",
        lambda room_number, message: AIExtractionOutput(
            tasks=[],
            notes=[],
            needs_review=True,
            review_reason="Guest message is ambiguous ('something later').",
        ),
    )

    resp = client.post(
        "/api/guest-requests",
        json={"room_number": "105", "message": "I need something later."},
    )
    assert resp.status_code == 201
    created = resp.json()
    assert created["processing_status"] == "needs_review"
    assert created["original_message"] == "I need something later."

    review_queue = client.get("/api/guest-requests/review").json()
    assert any(item["id"] == created["id"] for item in review_queue)

    # Empty resolution without task, note, or explanation must be rejected
    empty_resolve = client.post(
        f"/api/guest-requests/{created['id']}/resolve",
        json={"tasks": [], "notes": []},
    )
    assert empty_resolve.status_code == 422

    # Valid human resolution creates note and marks resolved
    resolved = client.post(
        f"/api/guest-requests/{created['id']}/resolve",
        json={
            "tasks": [
                {
                    "title": "Follow up with guest on late request",
                    "description": "Call Room 105 to clarify item needed later.",
                    "task_type": "guest_request",
                    "priority": "normal",
                }
            ],
            "notes": [{"content": "Called guest to confirm evening amenity delivery."}],
            "actor": "Elena Vance",
        },
    )
    assert resolved.status_code == 200
    assert resolved.json()["processing_status"] == "resolved"
    assert len(resolved.json()["created_tasks"]) == 1
    assert len(resolved.json()["created_notes"]) == 1

    # No longer in review queue
    queue_after = client.get("/api/guest-requests/review").json()
    assert not any(item["id"] == created["id"] for item in queue_after)


def test_ai_service_failure_preserves_original_message(client, monkeypatch, db_session_factory):
    def failing_ai(room_number: str, message: str):
        raise AIServiceError("Gemini upstream timeout")

    monkeypatch.setattr(
        "app.services.guest_request_service.interpret_guest_message",
        failing_ai,
    )

    resp = client.post(
        "/api/guest-requests",
        json={"room_number": "102", "message": "The AC isn't working."},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["processing_status"] == "failed"
    assert data["original_message"] == "The AC isn't working."
    assert "Gemini upstream timeout" in data["review_reason"]

    with db_session_factory() as db:
        saved = db.scalar(select(GuestRequest).where(GuestRequest.id == data["id"]))
        assert saved is not None
        assert saved.original_message == "The AC isn't working."
        assert saved.processing_status == GuestRequestStatus.FAILED


def test_guest_request_rejects_nonexistent_room(client):
    resp = client.post(
        "/api/guest-requests",
        json={"room_number": "999", "message": "Bring towels to room 999."},
    )
    assert resp.status_code == 404


def test_booking_events_deduplication_and_stale_ordering(client):
    # e1: checkout room 101 at 10:00Z
    e1 = client.post(
        "/api/events",
        json={
            "event_id": "e1",
            "type": "checkout",
            "room": "101",
            "occurred_at": "2027-01-10T10:00:00Z",
        },
    )
    assert e1.status_code == 200
    assert e1.json()["status"] == "applied"

    # Duplicate e1 must be ignored and not create another cleaning task
    e1_dup = client.post(
        "/api/events",
        json={
            "event_id": "e1",
            "type": "checkout",
            "room": "101",
            "occurred_at": "2027-01-10T10:00:00Z",
        },
    )
    assert e1_dup.status_code == 200
    assert e1_dup.json()["status"] == "duplicate"

    room_101 = client.get("/api/rooms/101").json()
    assert room_101["status"] == "dirty"
    assert len([t for t in room_101["tasks"] if t["task_type"] == "room_cleaning"]) == 1

    # e2: checkin room 102 at 14:00Z -> occupied
    e2 = client.post(
        "/api/events",
        json={
            "event_id": "e2",
            "type": "checkin",
            "room": "102",
            "occurred_at": "2027-01-10T14:00:00Z",
        },
    )
    assert e2.status_code == 200
    assert e2.json()["status"] == "applied"

    # e3: older checkout for room 102 at 09:00Z -> ignored as stale!
    e3 = client.post(
        "/api/events",
        json={
            "event_id": "e3",
            "type": "checkout",
            "room": "102",
            "occurred_at": "2027-01-10T09:00:00Z",
        },
    )
    assert e3.status_code == 200
    assert e3.json()["status"] == "ignored_stale"

    room_102 = client.get("/api/rooms/102").json()
    assert room_102["status"] == "occupied"

    events_list = client.get("/api/events").json()
    assert len(events_list) == 3
    assert {e["event_id"]: e["status"] for e in events_list} == {
        "e1": "applied",
        "e2": "applied",
        "e3": "ignored_stale",
    }


def test_ai_validation_flags_mismatched_room_and_empty_extraction():
    from app.services.ai_service import validate_ai_output

    # Message mentions room 999 while staff selected room 101 -> routed to review
    mismatched = validate_ai_output(
        AIExtractionOutput(
            tasks=[
                AIExtractedTask(
                    title="Deliver towels",
                    category="guest_request",
                    description="Deliver towels",
                )
            ],
            notes=[],
            needs_review=False,
        ),
        room_number="101",
        original_message="Bring towels to room 999.",
    )
    assert mismatched.needs_review is True
    assert "999" in (mismatched.review_reason or "")
    assert mismatched.tasks == []

    # Empty tasks & notes with needs_review=False -> routed to review
    empty_res = validate_ai_output(
        AIExtractionOutput(tasks=[], notes=[], needs_review=False),
        room_number="101",
        original_message="Hello",
    )
    assert empty_res.needs_review is True


def test_ai_service_handles_interactions_api_valid_and_invalid_json(monkeypatch):
    from types import SimpleNamespace
    from app.services import ai_service

    captured_calls = []

    class FakeInteractions:
        def __init__(self, output_text: str):
            self._output_text = output_text

        def create(self, **kwargs):
            captured_calls.append(kwargs)
            return SimpleNamespace(output_text=self._output_text)

    class FakeInvalidClient:
        def __init__(self, api_key: str):
            self.interactions = FakeInteractions("{not valid json")

    monkeypatch.setattr(
        ai_service,
        "get_settings",
        lambda: SimpleNamespace(
            gemini_api_key="test-key",
            gemini_model="gemini-3.5-flash-lite",
        ),
    )
    monkeypatch.setattr(ai_service.genai, "Client", FakeInvalidClient)

    try:
        ai_service.interpret_guest_message("101", "Please send extra towels.")
        assert False, "Expected AIServiceError for invalid JSON"
    except AIServiceError as exc:
        assert "invalid structured JSON" in str(exc)

    assert captured_calls[-1]["model"] == "gemini-3.5-flash-lite"
    assert captured_calls[-1]["response_format"]["mime_type"] == "application/json"

    class FakeValidClient:
        def __init__(self, api_key: str):
            self.interactions = FakeInteractions(
                '{"tasks":[{"title":"Deliver extra towels","category":"guest_request",'
                '"description":"Deliver two extra towels.","priority":"normal"}],'
                '"notes":[],"needs_review":false,"review_reason":null}'
            )

    monkeypatch.setattr(ai_service.genai, "Client", FakeValidClient)
    valid = ai_service.interpret_guest_message("101", "Please send two extra towels.")
    assert len(valid.tasks) == 1
    assert valid.tasks[0].title == "Deliver extra towels"


def test_assign_cleaner_to_completed_task_and_off_duty_cleaner_rejected(client, db_session_factory):
    from app.models.enums import CleanerAvailability

    # Complete task on Room 103 via checkout -> assign -> complete on Room 101
    co = client.post("/api/rooms/101/checkout").json()
    task_id = co["created_task"]["id"]
    cleaners = client.get("/api/cleaners").json()
    assert client.post(f"/api/tasks/{task_id}/complete").status_code == 200

    # Reassigning completed task must fail with 409
    reassign = client.post(
        f"/api/tasks/{task_id}/assign",
        json={"cleaner_id": cleaners[0]["id"]},
    )
    assert reassign.status_code == 409

    # Off-duty cleaner cannot be assigned to open task on Room 104
    with db_session_factory() as db:
        off_duty = Cleaner(name="Off Duty Tester", availability=CleanerAvailability.OFF_DUTY)
        db.add(off_duty)
        db.commit()
        off_duty_id = off_duty.id

    open_tasks = client.get("/api/tasks?status=open&room_number=104").json()
    assert len(open_tasks) >= 1
    bad_assign = client.post(
        f"/api/tasks/{open_tasks[0]['id']}/assign",
        json={"cleaner_id": off_duty_id},
    )
    assert bad_assign.status_code == 409


def test_guest_request_whitespace_and_double_resolve_rejected(client, monkeypatch):
    # Whitespace-only message rejected at schema validation
    blank = client.post(
        "/api/guest-requests",
        json={"room_number": "101", "message": "   "},
    )
    assert blank.status_code == 422

    # Route ambiguous message to review, resolve once, then second resolve -> 409
    monkeypatch.setattr(
        "app.services.guest_request_service.interpret_guest_message",
        lambda room_number, message: AIExtractionOutput(
            tasks=[],
            notes=[],
            needs_review=True,
            review_reason="Unclear request",
        ),
    )
    created = client.post(
        "/api/guest-requests",
        json={"room_number": "105", "message": "Maybe later"},
    ).json()
    req_id = created["id"]

    first = client.post(
        f"/api/guest-requests/{req_id}/resolve",
        json={"tasks": [], "notes": [], "resolution_note": "Spoke with guest"},
    )
    assert first.status_code == 200

    second = client.post(
        f"/api/guest-requests/{req_id}/resolve",
        json={"tasks": [], "notes": [], "resolution_note": "Duplicate resolve"},
    )
    assert second.status_code == 409


def test_booking_event_for_nonexistent_room_returns_404(client):
    resp = client.post(
        "/api/events",
        json={
            "event_id": "e-missing",
            "type": "checkout",
            "room": "999",
            "occurred_at": "2027-01-10T10:00:00Z",
        },
    )
    assert resp.status_code == 404


