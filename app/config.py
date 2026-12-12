"""Application settings read from environment variables (or .env in local development)."""

import os
from pathlib import Path

from dotenv import load_dotenv

DEFAULT_CORS_ORIGINS = "http://localhost:5173"


def parse_origins(raw: str) -> list[str]:
    """Split a comma-separated list of origins, ignoring spaces and empty items."""
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


# Variables that are already set (Docker, CI) win over the ones in .env.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]
CORS_ORIGINS = parse_origins(os.environ.get("CORS_ORIGINS", DEFAULT_CORS_ORIGINS))
