import json
import logging
import re

from google import genai
from pydantic import ValidationError

from app.config import get_settings
from app.schemas.guest_request import AIExtractionOutput

logger = logging.getLogger(__name__)

ROOM_MENTION_PATTERN = re.compile(r"\broom\s+#?(\d{2,4})\b", re.IGNORECASE)


class AIServiceError(Exception):
    """Raised when the external AI call fails or returns invalid structured output."""


def find_mismatched_room_mention(message: str, selected_room_number: str) -> str | None:
    """Return a referenced room number if the message explicitly names another room."""
    for match in ROOM_MENTION_PATTERN.finditer(message):
        mentioned = match.group(1)
        if mentioned != selected_room_number:
            return mentioned
    return None


def _format_ai_error(exc: Exception) -> str:
    """Convert raw upstream SDK errors into clean, staff-friendly review reasons."""
    raw = str(exc).lower()
    if "api_key_invalid" in raw or "api key not valid" in raw or "permission_denied" in raw:
        return "AI assistant could not authenticate (check server Gemini API key). Saved for manual review."
    if "timed out" in raw or "timeout" in raw or "deadline_exceeded" in raw:
        return "AI assistant timed out before responding. Saved for manual review."
    if "rate" in raw or "quota" in raw or "429" in raw or "resource_exhausted" in raw:
        return "AI assistant is temporarily busy (rate limit reached). Saved for manual review."
    return "AI assistant is temporarily unavailable. Saved for manual review."


def interpret_guest_message(room_number: str, message: str) -> AIExtractionOutput:
    """Call Gemini with structured JSON output and validate the parsed payload."""
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise AIServiceError(
            "AI assistant is not configured (missing server Gemini API key). Saved for manual review."
        )

    system_instruction = (
        "You are a hotel housekeeping operations assistant at The Grand Hotel.\n"
        f"Staff has already selected Room {room_number} for this guest message.\n"
        "Convert the guest's message into structured housekeeping/maintenance tasks and/or room notes.\n"
        "Strict rules:\n"
        "1. Never invent, choose, or switch to a different room number.\n"
        "2. Never change room status directly.\n"
        "3. Never fabricate actions the guest did not request.\n"
        "4. Use category='guest_request' for deliveries/amenities/service requests "
        "(e.g., extra towels, water, pillows).\n"
        "5. Use category='maintenance' for broken fixtures, AC, plumbing, electrical, or repairs.\n"
        "6. Use notes for room instructions or preferences (e.g., 'Do not clean the room today').\n"
        "7. If the message is vague, ambiguous, contradictory, or requests something unclear "
        "(e.g., 'I need something later'), set needs_review=true, provide a clear review_reason, "
        "and leave tasks and notes empty.\n"
        "8. Keep task titles short and imperative (e.g., 'Deliver extra towels')."
    )

    generation_config: dict[str, object] = {"temperature": 0.1}
    if "gemini-3" in settings.gemini_model:
        generation_config["thinking_level"] = "low"

    try:
        client = genai.Client(api_key=settings.gemini_api_key)
        interaction = client.interactions.create(
            model=settings.gemini_model,
            input=f"Selected room: {room_number}\nGuest message: {message}",
            system_instruction=system_instruction,
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": AIExtractionOutput.model_json_schema(),
            },
            generation_config=generation_config,
            store=False,
            timeout=20.0,
        )
    except Exception as exc:
        logger.warning("Gemini Interactions API call failed: %s", exc)
        raise AIServiceError(_format_ai_error(exc)) from exc

    raw_text = (getattr(interaction, "output_text", None) or "").strip()
    if not raw_text:
        raise AIServiceError("AI returned an empty response.")

    try:
        parsed = AIExtractionOutput.model_validate_json(raw_text)
    except (json.JSONDecodeError, ValidationError) as exc:
        raise AIServiceError(f"AI returned invalid structured JSON: {exc}") from exc

    return validate_ai_output(parsed, room_number=room_number, original_message=message)


def validate_ai_output(
    output: AIExtractionOutput,
    *,
    room_number: str,
    original_message: str,
) -> AIExtractionOutput:
    """Apply server-side safety rules to AI structured output."""
    mismatched_room = find_mismatched_room_mention(original_message, room_number)
    if mismatched_room is not None:
        return AIExtractionOutput(
            tasks=[],
            notes=[],
            needs_review=True,
            review_reason=(
                f"Message references room {mismatched_room}, which does not match "
                f"selected room {room_number}."
            ),
        )

    if output.needs_review:
        return AIExtractionOutput(
            tasks=[],
            notes=[],
            needs_review=True,
            review_reason=output.review_reason or "AI flagged this request for human review.",
        )

    if not output.tasks and not output.notes:
        return AIExtractionOutput(
            tasks=[],
            notes=[],
            needs_review=True,
            review_reason="No actionable tasks or room notes could be confidently extracted.",
        )

    return output
