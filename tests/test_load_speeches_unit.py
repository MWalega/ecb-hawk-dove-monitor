"""Unit tests for pure loader functions - no database involved."""

from scripts.load_speeches import infer_speaker_from_text, parse_speaker_names


def test_parse_speaker_names_single() -> None:
    assert parse_speaker_names("Christine Lagarde") == ["Christine Lagarde"]


def test_parse_speaker_names_multiple() -> None:
    assert parse_speaker_names("Christine Lagarde,Philip R. Lane") == [
        "Christine Lagarde",
        "Philip R. Lane",
    ]


def test_parse_speaker_names_empty() -> None:
    assert parse_speaker_names("") == []


KNOWN_NAMES = {"Isabel Schnabel", "Philip R. Lane", "Piero Cipollone"}


def test_infer_speaker_from_text_hit() -> None:
    text = "Speech by Isabel Schnabel, Member of the Executive Board of the ECB"
    assert infer_speaker_from_text(text, KNOWN_NAMES) == "Isabel Schnabel"


def test_infer_speaker_from_text_no_match() -> None:
    text = "Remarks at the annual conference on financial stability"
    assert infer_speaker_from_text(text, KNOWN_NAMES) is None


def test_infer_speaker_from_text_unknown_speaker_name() -> None:
    text = "Speech by John Smith, Governor of a national central bank"
    assert infer_speaker_from_text(text, KNOWN_NAMES) is None


def test_infer_speaker_from_text_ambiguous() -> None:
    text = "Panel discussion with Isabel Schnabel and Philip R. Lane"
    assert infer_speaker_from_text(text, KNOWN_NAMES) is None
