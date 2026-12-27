"""Unit tests for series parsing - no network calls, uses a saved real API response."""

import json
from datetime import date
from pathlib import Path

from scripts.load_series import parse_series_response, split_series_key

FIXTURES_DIR = Path(__file__).parent / "fixtures"


def test_split_series_key() -> None:
    assert split_series_key("ICP.M.U2.N.000000.4.ANR") == ("ICP", "M.U2.N.000000.4.ANR")


def test_split_series_key_daily() -> None:
    assert split_series_key("FM.D.U2.EUR.4F.KR.DFR.LEV") == ("FM", "D.U2.EUR.4F.KR.DFR.LEV")


def test_parse_series_response() -> None:
    payload = json.loads((FIXTURES_DIR / "icp_sample_response.json").read_text())

    parsed = parse_series_response(payload)

    assert parsed.frequency == "Monthly"
    assert parsed.unit == "Percentage change"
    assert "HICP" in parsed.name
    assert parsed.observations == [
        (date(2025, 10, 1), 2.1),
        (date(2025, 11, 1), 2.1),
        (date(2025, 12, 1), 1.9),
    ]


def test_parse_series_response_skips_periods_without_value() -> None:
    payload = json.loads((FIXTURES_DIR / "icp_sample_response.json").read_text())
    series = next(iter(payload["dataSets"][0]["series"].values()))
    series["observations"]["0"][0] = None  # The API lists some periods with no value.

    parsed = parse_series_response(payload)

    assert parsed.observations == [(date(2025, 11, 1), 2.1), (date(2025, 12, 1), 1.9)]
