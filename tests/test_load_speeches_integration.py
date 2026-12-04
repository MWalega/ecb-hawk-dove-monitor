"""Integration test: load_speeches() against a real database, checking idempotency."""

from pathlib import Path

from sqlalchemy import Engine, func
from sqlmodel import Session, select

from app.models import Speech
from scripts.load_speeches import load_speeches

SAMPLE_CSV = """date|speakers|title|subtitle|contents
2024-01-10|Christine Lagarde|Price stability|Speech at the ECB|Full text one.
2024-02-15|Christine Lagarde,Philip R. Lane|Joint remarks|Panel discussion|Full text two.
2024-03-20||Monetary policy update|Slides by Philip R. Lane, ECB Executive Board|Full text three.
2024-04-25|Philip R. Lane|Growth outlook|Speech at a conference|Full text four.
"""


def test_load_speeches_is_idempotent(test_engine: Engine, session: Session, tmp_path: Path) -> None:
    csv_path = tmp_path / "speeches.csv"
    csv_path.write_text(SAMPLE_CSV, encoding="utf-8")

    with Session(test_engine) as first_run_session:
        first_stats, first_unmatched = load_speeches(csv_path, first_run_session)

    assert first_stats["loaded"] == 4
    assert first_stats["skipped_existing"] == 0
    assert first_stats["skipped_malformed"] == 0
    assert first_stats["inferred"] == 1
    assert first_unmatched == []

    count_after_first = session.exec(select(func.count()).select_from(Speech)).one()
    assert count_after_first == 4

    with Session(test_engine) as second_run_session:
        second_stats, second_unmatched = load_speeches(csv_path, second_run_session)

    assert second_stats["loaded"] == 0
    assert second_stats["skipped_existing"] == 4
    assert second_stats["inferred"] == 0
    assert second_unmatched == []

    count_after_second = session.exec(select(func.count()).select_from(Speech)).one()
    assert count_after_second == 4
