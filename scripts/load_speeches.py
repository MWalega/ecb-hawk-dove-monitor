"""Load the ECB speeches CSV into the database."""

import csv
import sys
from datetime import date as date_type
from pathlib import Path

from sqlmodel import Session, select

from app.db import ENGINE, init_db
from app.models import Speaker, Speech

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CSV_PATH = DATA_DIR / "all_ECB_speeches.csv"


def parse_speaker_names(raw: str) -> list[str]:
    return [name.strip() for name in raw.split(",") if name.strip()]


def load_speeches(csv_path: Path, session: Session) -> dict[str, int]:
    stats = {"loaded": 0, "skipped_existing": 0, "skipped_malformed": 0, "speakers_created": 0}

    speaker_cache: dict[str, Speaker] = {
        speaker.name: speaker for speaker in session.exec(select(Speaker)).all()
    }

    with csv_path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="|")
        for row in reader:
            if any(value is None for value in row.values()):
                stats["skipped_malformed"] += 1
                continue

            speakers_raw = row["speakers"]
            title = row["title"]
            speech_date = date_type.fromisoformat(row["date"])

            exists = session.exec(
                select(Speech).where(
                    Speech.date == speech_date,
                    Speech.speakers_raw == speakers_raw,
                    Speech.title == title,
                )
            ).first()
            if exists is not None:
                stats["skipped_existing"] += 1
                continue

            speakers = []
            for name in parse_speaker_names(speakers_raw):
                speaker = speaker_cache.get(name)
                if speaker is None:
                    speaker = Speaker(name=name)
                    session.add(speaker)
                    speaker_cache[name] = speaker
                    stats["speakers_created"] += 1
                speakers.append(speaker)

            speech = Speech(
                date=speech_date,
                title=title,
                subtitle=row["subtitle"] or None,
                contents=row["contents"] or None,
                speakers_raw=speakers_raw,
                speakers=speakers,
            )
            session.add(speech)
            stats["loaded"] += 1

    session.commit()
    return stats


def main() -> None:
    if not CSV_PATH.exists():
        print(
            f"CSV file not found: {CSV_PATH}. Run scripts/download_speeches.py first.",
            file=sys.stderr,
        )
        sys.exit(1)

    init_db()
    with Session(ENGINE) as session:
        stats = load_speeches(CSV_PATH, session)

    print(f"Loaded {stats['loaded']} speeches, created {stats['speakers_created']} new speakers.")
    print(
        f"Skipped {stats['skipped_existing']} already-loaded speeches, "
        f"{stats['skipped_malformed']} malformed rows."
    )


if __name__ == "__main__":
    main()
