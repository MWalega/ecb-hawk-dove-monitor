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
