"""Load macro data series from the ECB Data Portal API."""

from dataclasses import dataclass
from datetime import date as date_type

import httpx
from sqlmodel import Session, select

from app.db import ENGINE, init_db
from app.models import Observation, SeriesDefinition

SERIES_KEYS = [
    # HICP moved from the ICP dataflow (last value December 2025) to the HICP dataflow in 2026,
    # when the ECOICOP 2 classification came in. The new series also covers the history.
    "HICP.M.U2.N.000000.4D0.ANR",
    "FM.D.U2.EUR.4F.KR.DFR.LEV",
]

ECB_DATA_API_BASE = "https://data-api.ecb.europa.eu/service/data"


@dataclass
class ParsedSeries:
    name: str
    frequency: str
    unit: str
    observations: list[tuple[date_type, float]]


def split_series_key(key: str) -> tuple[str, str]:
    flow_ref, _, dimension_key = key.partition(".")
    return flow_ref, dimension_key


def fetch_series_json(key: str) -> dict:
    flow_ref, dimension_key = split_series_key(key)
    url = f"{ECB_DATA_API_BASE}/{flow_ref}/{dimension_key}"
    response = httpx.get(url, headers={"Accept": "application/json"}, timeout=30.0)
    response.raise_for_status()
    return response.json()


def _find_series_attribute(structure: dict, attribute_id: str) -> str:
    for attribute in structure["attributes"]["series"]:
        if attribute["id"] == attribute_id:
            return attribute["values"][0]["name"]
    raise KeyError(attribute_id)


def _find_series_dimension(structure: dict, dimension_id: str) -> str:
    for dimension in structure["dimensions"]["series"]:
        if dimension["id"] == dimension_id:
            return dimension["values"][0]["name"]
    raise KeyError(dimension_id)


def parse_series_response(payload: dict) -> ParsedSeries:
    structure = payload["structure"]
    series_data = next(iter(payload["dataSets"][0]["series"].values()))
    periods = structure["dimensions"]["observation"][0]["values"]

    observations = []
    for index_str, obs_values in series_data["observations"].items():
        value = obs_values[0]
        if value is None:
            continue  # Periods listed without a value (e.g. before the series starts).
        period = periods[int(index_str)]
        obs_date = date_type.fromisoformat(period["start"][:10])
        observations.append((obs_date, value))
    observations.sort()

    return ParsedSeries(
        name=_find_series_attribute(structure, "TITLE_COMPL"),
        frequency=_find_series_dimension(structure, "FREQ"),
        unit=_find_series_attribute(structure, "UNIT"),
        observations=observations,
    )


def load_series(key: str, session: Session) -> dict[str, int]:
    payload = fetch_series_json(key)
    parsed = parse_series_response(payload)

    series_def = session.get(SeriesDefinition, key)
    if series_def is None:
        series_def = SeriesDefinition(
            key=key, name=parsed.name, frequency=parsed.frequency, unit=parsed.unit
        )
        session.add(series_def)
    else:
        series_def.name = parsed.name
        series_def.frequency = parsed.frequency
        series_def.unit = parsed.unit

    existing = {
        obs.date: obs
        for obs in session.exec(select(Observation).where(Observation.series_key == key)).all()
    }

    stats = {"inserted": 0, "updated": 0, "unchanged": 0}
    for obs_date, value in parsed.observations:
        existing_obs = existing.get(obs_date)
        if existing_obs is None:
            session.add(Observation(series_key=key, date=obs_date, value=value))
            stats["inserted"] += 1
        elif existing_obs.value != value:
            existing_obs.value = value
            stats["updated"] += 1
        else:
            stats["unchanged"] += 1

    session.commit()
    return stats


def main() -> None:
    init_db()
    with Session(ENGINE) as session:
        for key in SERIES_KEYS:
            stats = load_series(key, session)
            print(
                f"{key}: inserted {stats['inserted']}, updated {stats['updated']}, "
                f"unchanged {stats['unchanged']}."
            )


if __name__ == "__main__":
    main()
