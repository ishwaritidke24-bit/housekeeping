# Butler Housekeeping

A calm, operational hotel housekeeping management system built for **The Grand Hotel** demo property. It supports room status tracking (`Occupied`, `Dirty`, `Ready`), atomic checkout-to-cleaning workflows, cleaner assignment, Gemini-powered structured guest request parsing, a human review queue for unclear or failed AI requests, and idempotent booking event ingestion.

---

## Architecture

```
┌───────────────────────────┐        HTTPS / JSON        ┌──────────────────────────────┐
│   React + TypeScript UI   │ ─────────────────────────► │      FastAPI Backend API     │
│  (Vite + Tailwind CSS)    │                            │  Routers -> Services -> ORM  │
└───────────────────────────┘                            └──────────────┬───────────────┘
                                                                        │
                                                ┌───────────────────────┼───────────────────────┐
                                                ▼                                               ▼
                                 ┌──────────────────────────────┐                ┌──────────────────────────┐
                                 │  PostgreSQL (Neon) / SQLite  │                │   Google Gemini API      │
                                 │  SQLAlchemy 2.0 + Constraints│                │   (google-genai SDK)     │
                                 └──────────────────────────────┘                └──────────────────────────┘
```

### Key Engineering Decisions

- **Service-Layer Separation**: FastAPI routers (`app/routers/`) handle HTTP parsing and serialization only. Business rules, transactions, and validation live in `app/services/`.
- **Checkout Idempotency & Concurrency**: `POST /api/rooms/{room_number}/checkout` uses a conditional atomic update (`WHERE id = :id AND status = 'occupied'`) plus a database-level partial unique index (`uq_active_room_cleaning_per_room`) enforcing at most one active `room_cleaning` task per room. Room status update, task creation, and activity logging commit in a single transaction.
- **Task Isolation**: Completing a `room_cleaning` task transitions a `dirty` room to `ready`. Completing `guest_request` or `maintenance` tasks never alters room status.
- **Two-Phase Guest Request Reliability**: Incoming guest messages are committed to `guest_requests` *before* calling Gemini (no DB transaction is held open during the external API call). If Gemini is unconfigured, times out, returns invalid JSON, or flags ambiguity, the original message is preserved and routed to the Human Review Queue.
- **Out-of-Order Booking Events**: `POST /api/events` deduplicates by `event_id` and ignores stale events where `occurred_at < room.last_event_at` using timezone-aware UTC comparisons.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide icons
- **Backend**: Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, `psycopg` v3
- **Database**: PostgreSQL (Neon for production) and SQLite (local development via identical SQLAlchemy models)
- **AI**: Google Gemini API via official `google-genai` Python SDK Interactions API (`GEMINI_MODEL` configurable, defaults to `gemini-3.5-flash-lite`)
- **Testing**: `pytest` + FastAPI `TestClient`

---

## Database Schema

All models are defined in [`backend/app/models/entities.py`](backend/app/models/entities.py):

- **`rooms`**: `id`, `room_number` (unique `101`–`110`), `room_type`, `status` (`occupied | dirty | ready`), `guest_name`, `check_in_at`, `expected_checkout_at`, `last_event_at`, `updated_at`
- **`cleaners`**: `id`, `name` (unique), `availability` (`available | busy | off_duty`)
- **`tasks`**: `id`, `room_id` (FK), `title`, `description`, `task_type` (`room_cleaning | guest_request | maintenance`), `status` (`open | assigned | completed | needs_review`), `priority` (`low | normal | high | urgent`), `assigned_cleaner_id` (FK nullable), `created_at`, `completed_at`, partial unique index on `(room_id)` for active `room_cleaning` tasks
- **`notes`**: `id`, `room_id` (FK), `content`, `source` (`staff | ai_guest_request | review_resolution`), `created_at`
- **`guest_requests`**: `id`, `room_id` (FK), `original_message`, `processing_status` (`pending | processed | needs_review | failed | resolved`), `extracted_data` (JSON), `review_reason`, `created_at`, `updated_at`
- **`activities`**: `id`, `room_id` (FK), `task_id` (FK nullable), `action`, `description`, `actor`, `created_at`
- **`booking_events`**: `event_id` (PK), `room_id` (FK), `event_type` (`checkout | checkin`), `occurred_at`, `received_at`, `status` (`applied | ignored_stale | duplicate`)

On startup, `Base.metadata.create_all` initializes tables and `seed_database()` idempotently seeds 10 rooms (`101`–`110`), 4 cleaners, and consistent initial tasks/notes/activities.

---

## API Routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service & database connectivity check |
| `GET` | `/api/rooms` | Board summary metrics + all 10 rooms |
| `GET` | `/api/rooms/{room_number}` | Room details, tasks, notes, and activity log |
| `POST` | `/api/rooms/{room_number}/checkout` | Atomic checkout -> dirty + 1 cleaning task |
| `GET` | `/api/cleaners` | List housekeeping cleaners and availability |
| `GET` | `/api/tasks` | List tasks (optional `status`, `room_number` filters) |
| `POST` | `/api/tasks/{task_id}/assign` | Assign cleaner to an open/assigned task |
| `POST` | `/api/tasks/{task_id}/complete` | Complete task (readies room iff `room_cleaning`) |
| `POST` | `/api/guest-requests` | Submit natural-language guest message for AI extraction |
| `GET` | `/api/guest-requests` | List all guest request submissions |
| `GET` | `/api/guest-requests/review` | List requests awaiting human review |
| `POST` | `/api/guest-requests/{request_id}/resolve` | Manually add tasks/notes/explanation and resolve |
| `POST` | `/api/events` | Idempotent PMS checkout/check-in event processor |

---

## Local Setup

### 1. Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Optional: set GEMINI_API_KEY in backend\.env for live Gemini extraction
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API docs are available at `http://localhost:8000/docs`.

### 2. Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default / Example |
| --- | --- | --- |
| `ENVIRONMENT` | Runtime environment label | `development` |
| `DATABASE_URL` | SQLite or Neon PostgreSQL connection string | `sqlite:///./butler_housekeeping.db` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `GEMINI_API_KEY` | Server-side Google Gemini API key (optional; without it requests safely route to Review Queue) | _(keep secret)_ |
| `GEMINI_MODEL` | Gemini model identifier | `gemini-3.5-flash-lite` |

### Frontend (`frontend/.env`)

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL of the FastAPI backend | `http://localhost:8000` |

Never commit `.env` files or put `GEMINI_API_KEY` in frontend code.

---

## Tests

Run the automated backend test suite (uses isolated temporary SQLite databases and mocked AI calls, no paid API key required):

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Verify frontend TypeScript compilation and production bundle:

```powershell
cd frontend
npm run build
```

---

## Deployment (Vercel + Render + Neon)

1. **Neon PostgreSQL**:
   - Create a Neon project and copy the connection string (`postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require`).
2. **Render Backend**:
   - Connect the repository using [`render.yaml`](render.yaml) (`rootDir: backend`).
   - Set environment variables: `DATABASE_URL` (Neon URL), `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, and `CORS_ORIGINS` (your Vercel domain).
   - Tables and demo rooms (`101`–`110`) seed idempotently on first boot.
3. **Vercel Frontend**:
   - Import the repository with root directory `frontend` (uses [`frontend/vercel.json`](frontend/vercel.json)).
   - Set `VITE_API_BASE_URL` to your Render service URL (e.g., `https://butler-housekeeping-api.onrender.com`).

---

## Known Limitations

- **Single Demo Property & Shift Profile**: Designed intentionally for *The Grand Hotel* with a fixed 10-room demo floor (`101`–`110`) and a demo supervisor profile (`Elena Vance`), without authentication or multi-tenant permissions.
- **Schema Evolution**: Uses `SQLAlchemy Base.metadata.create_all` on startup for clean first-run deployment; future column-level migrations in production should adopt Alembic.
- **Polling / Manual Refresh**: The board refreshes automatically after every user action and via the manual Refresh button rather than WebSockets.
- **Gemini Key Requirement**: Without `GEMINI_API_KEY` configured on the backend, guest messages are safely persisted and routed to the Human Review Queue rather than auto-extracted.
