"""FastAPI application."""

import datetime

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.config import CORS_ORIGINS
from app.db import get_session
from app.models import Observation, SeriesDefinition, Speaker, Speech, SpeechSpeaker
from app.schemas import (
    HealthResponse,
    ObservationRead,
    SeriesObservationsResponse,
    SeriesRead,
    SpeakerSummary,
    SpeechListResponse,
    SpeechRead,
    SpeechSummary,
)

app = FastAPI(title="ECB Hawk/Dove Monitor")

# Browsers only let a page from another origin (the frontend) read our responses if we
# allow that origin explicitly. The API is read-only, so GET is the only method needed.
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET"],
)

SNIPPET_LENGTH = 240


def build_snippet(contents: str | None) -> str | None:
    if contents is None:
        return None
    if len(contents) <= SNIPPET_LENGTH:
        return contents
    return contents[:SNIPPET_LENGTH] + "…"


@app.get("/health")
def health(session: Session = Depends(get_session)) -> HealthResponse:
    try:
        session.exec(select(1))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail=f"Database unavailable: {exc}") from exc
    return HealthResponse(status="ok", database="connected")


@app.get("/speakers")
def list_speakers(session: Session = Depends(get_session)) -> list[SpeakerSummary]:
    rows = session.exec(
        select(
            Speaker.id,
            Speaker.name,
            func.count(Speech.id).label("speech_count"),
            func.min(Speech.date).label("first_speech_date"),
            func.max(Speech.date).label("last_speech_date"),
        )
        .join(SpeechSpeaker, SpeechSpeaker.speaker_id == Speaker.id)
        .join(Speech, Speech.id == SpeechSpeaker.speech_id)
        .group_by(Speaker.id, Speaker.name)
        .order_by(func.count(Speech.id).desc())
    ).all()
    return [
        SpeakerSummary(
            id=row.id,
            name=row.name,
            speech_count=row.speech_count,
            first_speech_date=row.first_speech_date,
            last_speech_date=row.last_speech_date,
        )
        for row in rows
    ]


@app.get("/speeches")
def list_speeches(
    speaker: str | None = Query(default=None),
    date_from: datetime.date | None = Query(default=None),
    date_to: datetime.date | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: Session = Depends(get_session),
) -> SpeechListResponse:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=422,
            detail=f"date_from ({date_from}) must not be after date_to ({date_to})",
        )

    conditions = []
    if speaker is not None:
        conditions.append(Speech.speakers.any(Speaker.name.ilike(f"%{speaker}%")))
    if date_from is not None:
        conditions.append(Speech.date >= date_from)
    if date_to is not None:
        conditions.append(Speech.date <= date_to)
    if q is not None:
        conditions.append(or_(Speech.title.ilike(f"%{q}%"), Speech.contents.ilike(f"%{q}%")))

    total = session.exec(select(func.count()).select_from(Speech).where(*conditions)).one()

    speeches = session.exec(
        select(Speech)
        .where(*conditions)
        .order_by(Speech.date.desc(), Speech.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    results = [
        SpeechSummary(
            id=speech.id,
            date=speech.date,
            title=speech.title,
            snippet=build_snippet(speech.contents),
            speakers=[speaker.name for speaker in speech.speakers],
        )
        for speech in speeches
    ]
    return SpeechListResponse(results=results, total=total, limit=limit, offset=offset)


@app.get("/speeches/{speech_id}")
def read_speech(speech_id: int, session: Session = Depends(get_session)) -> SpeechRead:
    speech = session.get(Speech, speech_id)
    if speech is None:
        raise HTTPException(status_code=404, detail="Speech not found")
    return SpeechRead(
        id=speech.id,
        date=speech.date,
        title=speech.title,
        subtitle=speech.subtitle,
        contents=speech.contents,
        speakers=[speaker.name for speaker in speech.speakers],
    )


@app.get("/series")
def list_series(session: Session = Depends(get_session)) -> list[SeriesRead]:
    series = session.exec(select(SeriesDefinition)).all()
    return [
        SeriesRead(key=s.key, name=s.name, frequency=s.frequency, unit=s.unit, source=s.source)
        for s in series
    ]


@app.get("/series/{key}")
def read_series(
    key: str,
    date_from: datetime.date | None = Query(default=None),
    date_to: datetime.date | None = Query(default=None),
    session: Session = Depends(get_session),
) -> SeriesObservationsResponse:
    series_def = session.get(SeriesDefinition, key)
    if series_def is None:
        raise HTTPException(status_code=404, detail="Series not found")

    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=422,
            detail=f"date_from ({date_from}) must not be after date_to ({date_to})",
        )

    conditions = [Observation.series_key == key]
    if date_from is not None:
        conditions.append(Observation.date >= date_from)
    if date_to is not None:
        conditions.append(Observation.date <= date_to)

    observations = session.exec(
        select(Observation).where(*conditions).order_by(Observation.date)
    ).all()

    return SeriesObservationsResponse(
        key=series_def.key,
        name=series_def.name,
        frequency=series_def.frequency,
        unit=series_def.unit,
        observations=[ObservationRead(date=o.date, value=o.value) for o in observations],
    )
