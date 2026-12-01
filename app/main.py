"""FastAPI application."""

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.db import get_session
from app.models import Speech
from app.schemas import HealthResponse, SpeechRead

app = FastAPI(title="ECB Hawk/Dove Monitor")


@app.get("/health")
def health(session: Session = Depends(get_session)) -> HealthResponse:
    try:
        session.exec(select(1))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail=f"Database unavailable: {exc}") from exc
    return HealthResponse(status="ok", database="connected")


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
