"""FastAPI application."""

import datetime

from fastapi import Depends, FastAPI, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.db import get_session
from app.models import Speaker, Speech
from app.schemas import HealthResponse, SpeechListResponse, SpeechRead, SpeechSummary

app = FastAPI(title="ECB Hawk/Dove Monitor")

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
