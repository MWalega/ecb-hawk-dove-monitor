"""Load the ECB speeches CSV into the database."""

import csv
import sys
from datetime import date as date_type
from pathlib import Path

from sqlmodel import Session, select

from app.db import ENGINE, init_db
from app.models import Speaker, Speech, SpeechSpeaker

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
CSV_PATH = DATA_DIR / "all_ECB_speeches.csv"


def parse_speaker_names(raw: str) -> list[str]:
    return [name.strip() for name in raw.split(",") if name.strip()]


def collect_known_speaker_names(csv_path: Path, existing_names: set[str]) -> set[str]:
    known = set(existing_names)
    with csv_path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="|")
        for row in reader:
            if any(value is None for value in row.values()):
                continue
            known.update(parse_speaker_names(row["speakers"]))
    return known


def infer_speaker_from_text(text: str, known_names: set[str]) -> str | None:
    lowered = text.lower()
    matches = {name for name in known_names if name.lower() in lowered}
    if len(matches) == 1:
        return next(iter(matches))
    return None


def load_speeches(
    csv_path: Path, session: Session
) -> tuple[dict[str, int], list[tuple[date_type, str]]]:
    stats = {
        "loaded": 0,
        "skipped_existing": 0,
        "skipped_malformed": 0,
        "speakers_created": 0,
        "inferred": 0,
    }
    unmatched: list[tuple[date_type, str]] = []

    speaker_cache: dict[str, Speaker] = {
        speaker.name: speaker for speaker in session.exec(select(Speaker)).all()
    }
    known_speaker_names = collect_known_speaker_names(csv_path, set(speaker_cache))

    with csv_path.open(newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter="|")
        for row in reader:
            if any(value is None for value in row.values()):
                stats["skipped_malformed"] += 1
                continue

            speakers_raw = row["speakers"]
            title = row["title"]
            subtitle = row["subtitle"] or None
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

            speaker_names = parse_speaker_names(speakers_raw)
            inferred = False
            if not speaker_names:
                candidate = infer_speaker_from_text(
                    f"{title} {subtitle or ''}", known_speaker_names
                )
                if candidate is not None:
                    speaker_names = [candidate]
                    inferred = True
                else:
                    unmatched.append((speech_date, title))

            speakers = []
            for name in speaker_names:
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
                subtitle=subtitle,
                contents=row["contents"] or None,
                speakers_raw=speakers_raw,
                speakers=speakers,
            )
            session.add(speech)

            if inferred:
                session.flush()
                link = session.exec(
                    select(SpeechSpeaker).where(
                        SpeechSpeaker.speech_id == speech.id,
                        SpeechSpeaker.speaker_id == speakers[0].id,
                    )
                ).one()
                link.source = "inferred_from_text"
                session.add(link)
                stats["inferred"] += 1

            stats["loaded"] += 1

    session.commit()
    return stats, unmatched


def main() -> None:
    if not CSV_PATH.exists():
        print(
            f"CSV file not found: {CSV_PATH}. Run scripts/download_speeches.py first.",
            file=sys.stderr,
        )
        sys.exit(1)

    init_db()
    with Session(ENGINE) as session:
        stats, unmatched = load_speeches(CSV_PATH, session)

    print(
        f"Loaded {stats['loaded']} speeches, created {stats['speakers_created']} new speakers "
        f"({stats['inferred']} with speaker inferred from title/subtitle)."
    )
    print(
        f"Skipped {stats['skipped_existing']} already-loaded speeches, "
        f"{stats['skipped_malformed']} malformed rows."
    )
    if unmatched:
        print(f"{len(unmatched)} speeches have no speaker and could not be matched:")
        for speech_date, title in unmatched:
            print(f"  - {speech_date}: {title}")


if __name__ == "__main__":
    main()
