from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    database: str
    environment: str


class BoardSummary(BaseModel):
    total_rooms: int
    occupied_rooms: int
    dirty_rooms: int
    ready_rooms: int
    pending_tasks: int
    review_queue_count: int
