"""Shared data schemas for the Call2Docs worker pipeline."""

from __future__ import annotations

from pydantic import BaseModel


class TagMarker(BaseModel):
    text: str
    timestamp: str
    offset_ms: int
    added_by: str


class WorkerRequest(BaseModel):
    audio_path: str
    project: str
    session_id: str
    session_dir: str
    markers: list[TagMarker] = []
    whisper_model: str = "base"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"


class TranscriptSegment(BaseModel):
    start: float
    end: float
    text: str
    speaker: str | None = None


class TodoItem(BaseModel):
    id: int
    text: str
    owner: str | None = None
    deadline: str | None = None
    done: bool = False


class DecisionItem(BaseModel):
    id: int
    text: str
    context: str | None = None


class MinutesSummary(BaseModel):
    session_id: str
    project: str
    date: str
    bullet_points: list[str]
    keywords: list[str]


class WorkerResponse(BaseModel):
    success: bool
    error: str | None = None
    transcript_path: str | None = None
    summary_path: str | None = None
    decisions_path: str | None = None
    todos_path: str | None = None
    keywords: list[str] = []
    segments: list[TranscriptSegment] = []
    summary: MinutesSummary | None = None
    todos: list[TodoItem] = []
    decisions: list[DecisionItem] = []
