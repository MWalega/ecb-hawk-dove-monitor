"""API response models, decoupled from the database table models."""

import datetime

from sqlmodel import SQLModel


class HealthResponse(SQLModel):
    status: str
    database: str


class SpeechRead(SQLModel):
    id: int
    date: datetime.date
    title: str
    subtitle: str | None
    contents: str | None
    speakers: list[str]


class SpeechSummary(SQLModel):
    id: int
    date: datetime.date
    title: str
    snippet: str | None
    speakers: list[str]


class SpeechListResponse(SQLModel):
    results: list[SpeechSummary]
    total: int
    limit: int
    offset: int


class SpeakerSummary(SQLModel):
    id: int
    name: str
    speech_count: int
    first_speech_date: datetime.date
    last_speech_date: datetime.date


class SeriesRead(SQLModel):
    key: str
    name: str
    frequency: str
    unit: str
    source: str


class ObservationRead(SQLModel):
    date: datetime.date
    value: float


class SeriesObservationsResponse(SQLModel):
    key: str
    name: str
    frequency: str
    unit: str
    observations: list[ObservationRead]


class SpeechTimelineItem(SQLModel):
    """Lightweight speech for the timeline: no contents, no snippet."""

    id: int
    date: datetime.date
    title: str
    speakers: list[str]
