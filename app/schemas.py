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
