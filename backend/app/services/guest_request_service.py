from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.exceptions import ConflictError, NotFoundError, ValidationDomainError
from app.models import Activity, GuestRequest, Note, Room, Task
from app.models.enums import (
    GuestRequestStatus,
    NoteSource,
    TaskPriority,
    TaskStatus,
    TaskType,
)
from app.schemas.guest_request import (
    AIExtractionOutput,
    CreateGuestRequestPayload,
    GuestRequestResponse,
    ResolveGuestRequestPayload,
)
from app.services.ai_service import AIServiceError, interpret_guest_message
from app.services.serializers import ensure_utc, serialize_note, serialize_task, utc_now


def _serialize_guest_request(
    req: GuestRequest,
    created_tasks: list[Task] | None = None,
    created_notes: list[Note] | None = None,
) -> GuestRequestResponse:
    return GuestRequestResponse(
        id=req.id,
        room_id=req.room_id,
        room_number=req.room.room_number,
        original_message=req.original_message,
        processing_status=req.processing_status,
        extracted_data=req.extracted_data,
        review_reason=req.review_reason,
        created_at=ensure_utc(req.created_at),  # type: ignore[arg-type]
        updated_at=ensure_utc(req.updated_at),  # type: ignore[arg-type]
        created_tasks=[serialize_task(t) for t in (created_tasks or [])],
        created_notes=[serialize_note(n) for n in (created_notes or [])],
    )


def submit_guest_request(
    db: Session,
    payload: CreateGuestRequestPayload,
) -> GuestRequestResponse:
    """Persist original guest request first, call Gemini outside any DB tx, then apply results."""
    room = db.scalar(select(Room).where(Room.room_number == payload.room_number))
    if room is None:
        raise NotFoundError(f"Room {payload.room_number} does not exist.")

    now = utc_now()
    # Step 1 (Tx 1): Save original message before calling Gemini so it is never lost.
    guest_request = GuestRequest(
        room_id=room.id,
        original_message=payload.message,
        processing_status=GuestRequestStatus.PENDING,
        review_reason="Pending AI processing.",
        created_at=now,
        updated_at=now,
    )
    db.add(guest_request)
    db.commit()
    request_id = guest_request.id
    room_id = room.id
    room_number = room.room_number

    # Step 2 (No open DB transaction): Call Gemini API.
    extraction: AIExtractionOutput | None = None
    ai_error: str | None = None
    try:
        extraction = interpret_guest_message(room_number=room_number, message=payload.message)
    except AIServiceError as exc:
        ai_error = str(exc)
    except Exception as exc:
        ai_error = f"Unexpected AI processing error: {exc}"

    # Step 3 (Tx 2): Apply AI extraction or route safely to human review.
    tx2_now = utc_now()
    persisted_req = db.scalar(
        select(GuestRequest)
        .where(GuestRequest.id == request_id)
        .options(selectinload(GuestRequest.room))
    )
    assert persisted_req is not None

    created_tasks: list[Task] = []
    created_notes: list[Note] = []

    try:
        if ai_error is not None:
            persisted_req.processing_status = GuestRequestStatus.FAILED
            persisted_req.review_reason = ai_error
            persisted_req.extracted_data = None
            persisted_req.updated_at = tx2_now
            db.add(
                Activity(
                    room_id=room_id,
                    action="guest_request_failed",
                    description=f"Guest request #{request_id} routed to review queue: {ai_error}",
                    actor="AI Assistant",
                    created_at=tx2_now,
                )
            )
            db.commit()
        elif extraction is not None and extraction.needs_review:
            persisted_req.processing_status = GuestRequestStatus.NEEDS_REVIEW
            persisted_req.review_reason = (
                extraction.review_reason or "Request requires human review."
            )
            persisted_req.extracted_data = extraction.model_dump()
            persisted_req.updated_at = tx2_now
            db.add(
                Activity(
                    room_id=room_id,
                    action="guest_request_needs_review",
                    description=(
                        f"Guest request #{request_id} flagged for human review: "
                        f"{persisted_req.review_reason}"
                    ),
                    actor="AI Assistant",
                    created_at=tx2_now,
                )
            )
            db.commit()
        else:
            assert extraction is not None
            persisted_req.processing_status = GuestRequestStatus.PROCESSED
            persisted_req.review_reason = None
            persisted_req.extracted_data = extraction.model_dump()
            persisted_req.updated_at = tx2_now

            for item in extraction.tasks:
                task = Task(
                    room_id=room_id,
                    title=item.title,
                    description=item.description,
                    task_type=TaskType(item.category),
                    status=TaskStatus.OPEN,
                    priority=TaskPriority(item.priority),
                    created_at=tx2_now,
                )
                db.add(task)
                created_tasks.append(task)

            for note_item in extraction.notes:
                note = Note(
                    room_id=room_id,
                    content=note_item.content,
                    source=NoteSource.AI_GUEST_REQUEST,
                    created_at=tx2_now,
                )
                db.add(note)
                created_notes.append(note)

            db.flush()

            summary_parts = []
            if created_tasks:
                summary_parts.append(f"{len(created_tasks)} task(s)")
            if created_notes:
                summary_parts.append(f"{len(created_notes)} note(s)")
            db.add(
                Activity(
                    room_id=room_id,
                    task_id=created_tasks[0].id if len(created_tasks) == 1 else None,
                    action="guest_request_processed",
                    description=(
                        f"AI processed guest request #{request_id} into "
                        + " and ".join(summary_parts)
                        + "."
                    ),
                    actor="AI Assistant",
                    created_at=tx2_now,
                )
            )
            db.commit()
    except Exception:
        db.rollback()
        raise

    db.expire_all()
    final_req = db.scalar(
        select(GuestRequest)
        .where(GuestRequest.id == request_id)
        .options(selectinload(GuestRequest.room))
    )
    assert final_req is not None
    task_ids = [t.id for t in created_tasks]
    note_ids = [n.id for n in created_notes]
    loaded_tasks = (
        list(
            db.scalars(
                select(Task)
                .where(Task.id.in_(task_ids))
                .options(selectinload(Task.room), selectinload(Task.assigned_cleaner))
            ).all()
        )
        if task_ids
        else []
    )
    loaded_notes = (
        list(db.scalars(select(Note).where(Note.id.in_(note_ids))).all()) if note_ids else []
    )
    return _serialize_guest_request(final_req, loaded_tasks, loaded_notes)


def list_guest_requests(db: Session) -> list[GuestRequestResponse]:
    requests = list(
        db.scalars(
            select(GuestRequest)
            .options(selectinload(GuestRequest.room))
            .order_by(GuestRequest.created_at.desc(), GuestRequest.id.desc())
        ).all()
    )
    return [_serialize_guest_request(r) for r in requests]


def list_review_queue(db: Session) -> list[GuestRequestResponse]:
    requests = list(
        db.scalars(
            select(GuestRequest)
            .where(
                GuestRequest.processing_status.in_(
                    [
                        GuestRequestStatus.PENDING,
                        GuestRequestStatus.NEEDS_REVIEW,
                        GuestRequestStatus.FAILED,
                    ]
                )
            )
            .options(selectinload(GuestRequest.room))
            .order_by(GuestRequest.created_at.asc(), GuestRequest.id.asc())
        ).all()
    )
    return [_serialize_guest_request(r) for r in requests]


def resolve_guest_request(
    db: Session,
    request_id: int,
    payload: ResolveGuestRequestPayload,
) -> GuestRequestResponse:
    """Resolve a flagged/failed guest request by recording tasks, notes, or resolution outcome."""
    req = db.scalar(
        select(GuestRequest)
        .where(GuestRequest.id == request_id)
        .options(selectinload(GuestRequest.room))
    )
    if req is None:
        raise NotFoundError(f"Guest request {request_id} was not found.")

    if req.processing_status == GuestRequestStatus.RESOLVED:
        raise ConflictError(f"Guest request {request_id} has already been resolved.")

    if req.processing_status == GuestRequestStatus.PROCESSED:
        raise ConflictError(f"Guest request {request_id} was already processed automatically.")

    resolution_note = (payload.resolution_note or "").strip()
    if not payload.tasks and not payload.notes and not resolution_note:
        raise ValidationDomainError(
            "Resolution requires creating at least one task or note, or recording a resolution note."
        )

    now = utc_now()
    created_tasks: list[Task] = []
    created_notes: list[Note] = []

    try:
        for task_input in payload.tasks:
            if task_input.task_type == TaskType.ROOM_CLEANING:
                raise ValidationDomainError(
                    "Room turnover cleaning tasks are created only on checkout."
                )
            task = Task(
                room_id=req.room_id,
                title=task_input.title.strip(),
                description=task_input.description.strip(),
                task_type=task_input.task_type,
                status=TaskStatus.OPEN,
                priority=task_input.priority,
                created_at=now,
            )
            db.add(task)
            created_tasks.append(task)

        for note_input in payload.notes:
            note = Note(
                room_id=req.room_id,
                content=note_input.content.strip(),
                source=NoteSource.REVIEW_RESOLUTION,
                created_at=now,
            )
            db.add(note)
            created_notes.append(note)

        db.flush()

        outcome_parts: list[str] = []
        if created_tasks:
            outcome_parts.append(
                f"created {len(created_tasks)} task(s): "
                + ", ".join(t.title for t in created_tasks)
            )
        if created_notes:
            outcome_parts.append(f"added {len(created_notes)} room note(s)")
        if resolution_note:
            outcome_parts.append(f"note: {resolution_note}")

        outcome_summary = "; ".join(outcome_parts)
        req.processing_status = GuestRequestStatus.RESOLVED
        req.updated_at = now
        req.extracted_data = {
            **(req.extracted_data or {}),
            "resolution": {
                "resolved_by": payload.actor,
                "resolved_at": now.isoformat(),
                "tasks_created": [t.title for t in created_tasks],
                "notes_created": [n.content for n in created_notes],
                "resolution_note": resolution_note or None,
            },
        }

        db.add(
            Activity(
                room_id=req.room_id,
                task_id=created_tasks[0].id if len(created_tasks) == 1 else None,
                action="guest_request_resolved",
                description=(
                    f"Resolved guest request #{req.id} ({outcome_summary})."
                ),
                actor=payload.actor,
                created_at=now,
            )
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    db.expire_all()
    final_req = db.scalar(
        select(GuestRequest)
        .where(GuestRequest.id == request_id)
        .options(selectinload(GuestRequest.room))
    )
    assert final_req is not None
    task_ids = [t.id for t in created_tasks]
    note_ids = [n.id for n in created_notes]
    loaded_tasks = (
        list(
            db.scalars(
                select(Task)
                .where(Task.id.in_(task_ids))
                .options(selectinload(Task.room), selectinload(Task.assigned_cleaner))
            ).all()
        )
        if task_ids
        else []
    )
    loaded_notes = (
        list(db.scalars(select(Note).where(Note.id.in_(note_ids))).all()) if note_ids else []
    )
    return _serialize_guest_request(final_req, loaded_tasks, loaded_notes)
