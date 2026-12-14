"""Database engine and session management."""

from collections.abc import Generator

from sqlmodel import Session, SQLModel, create_engine

from app.config import DATABASE_URL

ENGINE = create_engine(DATABASE_URL)


def init_db() -> None:
    SQLModel.metadata.create_all(ENGINE)


def get_session() -> Generator[Session, None, None]:
    with Session(ENGINE) as session:
        yield session
