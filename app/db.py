"""Database engine and session management."""

import os
from collections.abc import Generator
from pathlib import Path

from dotenv import load_dotenv
from sqlmodel import Session, SQLModel, create_engine

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]
ENGINE = create_engine(DATABASE_URL)


def init_db() -> None:
    SQLModel.metadata.create_all(ENGINE)


def get_session() -> Generator[Session, None, None]:
    with Session(ENGINE) as session:
        yield session
