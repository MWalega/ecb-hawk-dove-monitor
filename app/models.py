"""SQLModel table definitions for speeches, speakers, and macro data series."""

import datetime

from sqlmodel import Field, Relationship, SQLModel, UniqueConstraint


class SpeechSpeaker(SQLModel, table=True):
    __tablename__ = "speech_speaker"

    speech_id: int = Field(foreign_key="speech.id", primary_key=True)
    speaker_id: int = Field(foreign_key="speaker.id", primary_key=True)
    source: str = Field(default="csv")


class Speaker(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)

    speeches: list["Speech"] = Relationship(back_populates="speakers", link_model=SpeechSpeaker)


class Speech(SQLModel, table=True):
    __table_args__ = (
        UniqueConstraint("date", "speakers_raw", "title", name="uq_speech_natural_key"),
    )

    id: int | None = Field(default=None, primary_key=True)
    date: datetime.date = Field(index=True)
    title: str
    subtitle: str | None = None
    contents: str | None = None
    speakers_raw: str

    speakers: list[Speaker] = Relationship(back_populates="speeches", link_model=SpeechSpeaker)


class SeriesDefinition(SQLModel, table=True):
    __tablename__ = "series_definition"

    key: str = Field(primary_key=True)
    name: str
    frequency: str
    unit: str
    source: str = Field(default="ECB Data Portal")


class Observation(SQLModel, table=True):
    __tablename__ = "observation"

    series_key: str = Field(foreign_key="series_definition.key", primary_key=True)
    date: datetime.date = Field(primary_key=True)
    value: float
