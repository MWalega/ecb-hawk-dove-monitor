"""Tests for the CORS headers that let the browser frontend call the API."""

import pytest
from fastapi.testclient import TestClient

from app.config import CORS_ORIGINS, parse_origins

ALLOWED_ORIGIN = CORS_ORIGINS[0]
FOREIGN_ORIGIN = "http://evil.example"


def preflight(client: TestClient, origin: str, method: str) -> int:
    """Send the OPTIONS request a browser makes before a non-simple request."""
    response = client.options(
        "/speeches", headers={"Origin": origin, "Access-Control-Request-Method": method}
    )
    return response.status_code


def test_allowed_origin_gets_cors_header(client: TestClient) -> None:
    response = client.get("/health", headers={"Origin": ALLOWED_ORIGIN})
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == ALLOWED_ORIGIN


def test_foreign_origin_gets_no_cors_header(client: TestClient) -> None:
    response = client.get("/health", headers={"Origin": FOREIGN_ORIGIN})
    # The server still answers: it is the browser that blocks access when the header is missing.
    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_preflight_allows_only_get_from_allowed_origin(client: TestClient) -> None:
    assert preflight(client, ALLOWED_ORIGIN, "GET") == 200
    assert preflight(client, ALLOWED_ORIGIN, "POST") == 400
    assert preflight(client, FOREIGN_ORIGIN, "GET") == 400


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("http://localhost:5173", ["http://localhost:5173"]),
        (" http://a.example , http://b.example,", ["http://a.example", "http://b.example"]),
        ("", []),
    ],
)
def test_parse_origins(raw: str, expected: list[str]) -> None:
    assert parse_origins(raw) == expected
