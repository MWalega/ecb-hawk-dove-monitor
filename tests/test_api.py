"""Integration tests for the FastAPI endpoints, against the test database."""

import datetime

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.models import SeriesDefinition, Speech


def test_health(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_read_speech_found(client: TestClient, sample_speeches: list[Speech]) -> None:
    target = sample_speeches[0]
    response = client.get(f"/speeches/{target.id}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == target.id
    assert body["title"] == "Forward guidance"
    assert body["speakers"] == ["Mario Draghi"]


def test_read_speech_not_found(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speeches/999999")
    assert response.status_code == 404


def test_list_speeches_no_filters(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speeches", params={"limit": 100})
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 13
    assert len(body["results"]) == 13


def test_list_speeches_filter_by_speaker(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speeches", params={"speaker": "lagarde", "limit": 100})
    body = response.json()
    assert body["total"] == 5
    assert all("Christine Lagarde" in r["speakers"] for r in body["results"])


def test_list_speeches_filter_by_date_range(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get(
        "/speeches",
        params={"date_from": "2021-01-01", "date_to": "2022-12-31", "limit": 100},
    )
    body = response.json()
    assert body["total"] == 6


def test_list_speeches_filter_by_q(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speeches", params={"q": "inflation", "limit": 100})
    body = response.json()
    assert body["total"] == 4


def test_list_speeches_combined_filters(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get(
        "/speeches",
        params={"speaker": "lagarde", "date_from": "2021-01-01", "limit": 100},
    )
    body = response.json()
    assert body["total"] == 3


def test_list_speeches_pagination(client: TestClient, sample_speeches: list[Speech]) -> None:
    by_title = {s.title: s.id for s in sample_speeches}
    expected_order = [
        "The inflation puzzle",
        "Climate and monetary policy",
        "Labour markets",
        "Inflation dynamics in the euro area",
        "Growth and investment",
        "Central bank independence",
        "Joint remarks on inflation",
        "Monetary policy stance",
        "Inflation outlook",
        "Price stability",
        "Closing remarks",
        "Sovereign debt markets",
        "Forward guidance",
    ]
    expected_ids = [by_title[title] for title in expected_order]

    page1 = client.get("/speeches", params={"limit": 5, "offset": 0}).json()
    page2 = client.get("/speeches", params={"limit": 5, "offset": 5}).json()
    page3 = client.get("/speeches", params={"limit": 5, "offset": 10}).json()

    assert [r["id"] for r in page1["results"]] == expected_ids[0:5]
    assert [r["id"] for r in page2["results"]] == expected_ids[5:10]
    assert [r["id"] for r in page3["results"]] == expected_ids[10:13]
    assert page1["total"] == page2["total"] == page3["total"] == 13


def test_list_speeches_limit_too_high(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speeches", params={"limit": 101})
    assert response.status_code == 422


def test_list_speeches_date_from_after_date_to(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get("/speeches", params={"date_from": "2022-01-01", "date_to": "2021-01-01"})
    assert response.status_code == 422


def test_list_speeches_unknown_speaker_returns_empty(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get("/speeches", params={"speaker": "nonexistent-speaker"})
    body = response.json()
    assert body["total"] == 0
    assert body["results"] == []


def test_speech_timeline_returns_all_speeches_oldest_first(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get("/speeches/timeline")
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 13
    dates = [item["date"] for item in body]
    assert dates == sorted(dates)
    assert body[0] == {
        "id": sample_speeches[0].id,
        "date": "2019-04-07",
        "title": "Forward guidance",
        "speakers": ["Mario Draghi"],
    }


def test_speech_timeline_has_no_page_limit(client: TestClient, session: Session) -> None:
    # More speeches than the largest page of /speeches (100) must all come back.
    for day in range(150):
        session.add(
            Speech(
                date=datetime.date(2020, 1, 1) + datetime.timedelta(days=day),
                title=f"Speech {day}",
                speakers_raw="Nobody",
            )
        )
    session.commit()
    response = client.get("/speeches/timeline")
    assert len(response.json()) == 150


def test_speech_timeline_lists_every_speaker(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    body = client.get("/speeches/timeline").json()
    joint = next(item for item in body if item["title"] == "Joint remarks on inflation")
    assert sorted(joint["speakers"]) == ["Christine Lagarde", "Philip Lane"]


def test_speech_timeline_date_range(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get(
        "/speeches/timeline", params={"date_from": "2021-01-01", "date_to": "2022-12-31"}
    )
    assert len(response.json()) == 6


def test_speech_timeline_date_from_after_date_to(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get(
        "/speeches/timeline", params={"date_from": "2022-01-01", "date_to": "2021-01-01"}
    )
    assert response.status_code == 422


def test_speech_timeline_is_gzipped_on_request(
    client: TestClient, sample_speeches: list[Speech]
) -> None:
    response = client.get("/speeches/timeline", headers={"Accept-Encoding": "gzip"})
    assert response.headers["content-encoding"] == "gzip"
    assert len(response.json()) == 13  # The client decompresses transparently.


def test_list_speakers(client: TestClient, sample_speeches: list[Speech]) -> None:
    response = client.get("/speakers")
    assert response.status_code == 200
    by_name = {s["name"]: s for s in response.json()}

    assert by_name["Christine Lagarde"]["speech_count"] == 5
    assert by_name["Christine Lagarde"]["first_speech_date"] == "2020-01-10"
    assert by_name["Christine Lagarde"]["last_speech_date"] == "2022-01-12"

    assert by_name["Philip Lane"]["speech_count"] == 4
    assert by_name["Philip Lane"]["first_speech_date"] == "2021-09-05"
    assert by_name["Philip Lane"]["last_speech_date"] == "2022-11-02"

    assert by_name["Mario Draghi"]["speech_count"] == 3
    assert by_name["Isabel Schnabel"]["speech_count"] == 2

    counts = [s["speech_count"] for s in response.json()]
    assert counts == sorted(counts, reverse=True)


def test_list_series(client: TestClient, sample_series: SeriesDefinition) -> None:
    response = client.get("/series")
    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["key"] == "TEST.M.X.1"
    assert body[0]["name"] == "Test monthly series"
    assert body[0]["frequency"] == "Monthly"
    assert body[0]["unit"] == "Percentage change"
    assert body[0]["source"] == "ECB Data Portal"


def test_read_series_all_observations(client: TestClient, sample_series: SeriesDefinition) -> None:
    response = client.get("/series/TEST.M.X.1")
    assert response.status_code == 200
    body = response.json()
    assert [o["date"] for o in body["observations"]] == [
        "2023-01-01",
        "2023-02-01",
        "2023-03-01",
        "2023-04-01",
    ]


def test_read_series_date_range(client: TestClient, sample_series: SeriesDefinition) -> None:
    response = client.get(
        "/series/TEST.M.X.1", params={"date_from": "2023-02-01", "date_to": "2023-03-01"}
    )
    body = response.json()
    assert [o["date"] for o in body["observations"]] == ["2023-02-01", "2023-03-01"]


def test_read_series_not_found(client: TestClient, sample_series: SeriesDefinition) -> None:
    response = client.get("/series/NONEXISTENT.KEY")
    assert response.status_code == 404


def test_read_series_date_from_after_date_to(
    client: TestClient, sample_series: SeriesDefinition
) -> None:
    response = client.get(
        "/series/TEST.M.X.1", params={"date_from": "2023-04-01", "date_to": "2023-01-01"}
    )
    assert response.status_code == 422


def read_step_series(client: TestClient, **params: str) -> list[tuple[str, float]]:
    response = client.get("/series/TEST.D.STEP.1", params=params)
    assert response.status_code == 200
    return [(o["date"], o["value"]) for o in response.json()["observations"]]


def test_read_series_returns_every_observation_by_default(
    client: TestClient, step_series: SeriesDefinition
) -> None:
    assert len(read_step_series(client)) == 7


def test_read_series_changes_only(client: TestClient, step_series: SeriesDefinition) -> None:
    # First observation, each change, and the last observation (so a step line reaches it).
    assert read_step_series(client, changes_only="true") == [
        ("2023-01-01", 2.0),
        ("2023-01-03", 2.5),
        ("2023-01-06", 3.0),
        ("2023-01-07", 3.0),
    ]


def test_read_series_changes_only_keeps_value_in_effect_at_range_start(
    client: TestClient, step_series: SeriesDefinition
) -> None:
    # 2.5 was set on 01-03; the range starts later, but the rate in effect must be there.
    assert read_step_series(
        client, changes_only="true", date_from="2023-01-04", date_to="2023-01-06"
    ) == [
        ("2023-01-04", 2.5),
        ("2023-01-06", 3.0),
    ]
