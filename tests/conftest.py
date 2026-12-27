"""Shared pytest fixtures: test database, session, API client, sample data."""

import os
from collections.abc import Generator

import psycopg
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, delete
from sqlalchemy.engine import make_url
from sqlmodel import Session, SQLModel, create_engine

from app.db import DATABASE_URL, get_session
from app.main import app
from app.models import Observation, SeriesDefinition, Speaker, Speech, SpeechSpeaker

TEST_DATABASE_URL = os.environ["TEST_DATABASE_URL"]


def _ensure_test_database_exists() -> None:
    test_db_name = make_url(TEST_DATABASE_URL).database
    with psycopg.connect(DATABASE_URL.replace("+psycopg", ""), autocommit=True) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", (test_db_name,)
        ).fetchone()
        if exists is None:
            conn.execute(f'CREATE DATABASE "{test_db_name}"')


@pytest.fixture(scope="session")
def test_engine() -> Engine:
    _ensure_test_database_exists()
    engine = create_engine(TEST_DATABASE_URL)
    SQLModel.metadata.create_all(engine)
    return engine


@pytest.fixture
def session(test_engine: Engine) -> Generator[Session, None, None]:
    with Session(test_engine) as session:
        session.exec(delete(SpeechSpeaker))
        session.exec(delete(Speech))
        session.exec(delete(Speaker))
        session.exec(delete(Observation))
        session.exec(delete(SeriesDefinition))
        session.commit()
        yield session


@pytest.fixture
def client(session: Session) -> Generator[TestClient, None, None]:
    def get_test_session() -> Generator[Session, None, None]:
        yield session

    app.dependency_overrides[get_session] = get_test_session
    yield TestClient(app)
    app.dependency_overrides.clear()


SAMPLE_SPEECHES = [
    ("2019-04-07", ["Mario Draghi"], "Forward guidance"),
    ("2019-08-14", ["Mario Draghi"], "Sovereign debt markets"),
    ("2019-10-30", ["Mario Draghi"], "Closing remarks"),
    ("2020-01-10", ["Christine Lagarde"], "Price stability"),
    ("2020-06-15", ["Christine Lagarde"], "Inflation outlook"),
    ("2021-02-20", ["Christine Lagarde"], "Monetary policy stance"),
    ("2021-09-05", ["Christine Lagarde", "Philip Lane"], "Joint remarks on inflation"),
    ("2022-01-12", ["Christine Lagarde"], "Central bank independence"),
    ("2022-03-11", ["Philip Lane"], "Growth and investment"),
    ("2022-07-30", ["Philip Lane"], "Inflation dynamics in the euro area"),
    ("2022-11-02", ["Philip Lane"], "Labour markets"),
    ("2023-01-18", ["Isabel Schnabel"], "Climate and monetary policy"),
    ("2023-05-25", ["Isabel Schnabel"], "The inflation puzzle"),
]


@pytest.fixture
def sample_speeches(session: Session) -> list[Speech]:
    speaker_cache: dict[str, Speaker] = {}
    speeches = []
    for date_str, speaker_names, title in SAMPLE_SPEECHES:
        speakers = []
        for name in speaker_names:
            speaker = speaker_cache.get(name)
            if speaker is None:
                speaker = Speaker(name=name)
                session.add(speaker)
                speaker_cache[name] = speaker
            speakers.append(speaker)
        speech = Speech(
            date=date_str,
            title=title,
            subtitle=None,
            contents=None,
            speakers_raw=",".join(speaker_names),
            speakers=speakers,
        )
        session.add(speech)
        speeches.append(speech)
    session.commit()
    return speeches


SAMPLE_OBSERVATIONS = [
    ("2023-01-01", 2.0),
    ("2023-02-01", 2.5),
    ("2023-03-01", 3.0),
    ("2023-04-01", 2.8),
]


@pytest.fixture
def sample_series(session: Session) -> SeriesDefinition:
    series_def = SeriesDefinition(
        key="TEST.M.X.1",
        name="Test monthly series",
        frequency="Monthly",
        unit="Percentage change",
    )
    session.add(series_def)
    session.flush()
    for date_str, value in SAMPLE_OBSERVATIONS:
        session.add(Observation(series_key=series_def.key, date=date_str, value=value))
    session.commit()
    return series_def


# A daily policy-rate-like series: the value only changes on "decision" days.
STEP_OBSERVATIONS = [
    ("2023-01-01", 2.0),
    ("2023-01-02", 2.0),
    ("2023-01-03", 2.5),
    ("2023-01-04", 2.5),
    ("2023-01-05", 2.5),
    ("2023-01-06", 3.0),
    ("2023-01-07", 3.0),
]


@pytest.fixture
def step_series(session: Session) -> SeriesDefinition:
    series_def = SeriesDefinition(
        key="TEST.D.STEP.1", name="Test step series", frequency="Daily", unit="Percent"
    )
    session.add(series_def)
    session.flush()
    for date_str, value in STEP_OBSERVATIONS:
        session.add(Observation(series_key=series_def.key, date=date_str, value=value))
    session.commit()
    return series_def
