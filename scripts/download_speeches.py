"""Download the ECB speeches dataset (CSV) into data/."""

import argparse
import os
import sys
from pathlib import Path

import httpx

SPEECHES_CSV_URL = "https://www.ecb.europa.eu/press/key/shared/data/all_ECB_speeches.csv"
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DEFAULT_OUTPUT_PATH = DATA_DIR / "all_ECB_speeches.csv"


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Download the ECB speeches dataset CSV.")
    parser.add_argument(
        "--force",
        action="store_true",
        help="Download even if the destination file already exists.",
    )
    return parser.parse_args()


def download_csv(url: str, destination: Path, *, force: bool) -> None:
    if destination.exists() and not force:
        print(f"File already exists, skipping download (use --force to re-download): {destination}")
        return

    destination.parent.mkdir(parents=True, exist_ok=True)

    print(f"Downloading ECB speeches dataset from {url} ...")
    tmp_path = destination.with_suffix(destination.suffix + ".tmp")
    with httpx.stream("GET", url, timeout=30.0, follow_redirects=True) as response:
        response.raise_for_status()
        with tmp_path.open("wb") as f:
            for chunk in response.iter_bytes():
                f.write(chunk)
    os.replace(tmp_path, destination)

    size_mb = destination.stat().st_size / (1024 * 1024)
    print(f"Saved {destination} ({size_mb:.2f} MB)")


def main() -> None:
    args = parse_args()
    try:
        download_csv(SPEECHES_CSV_URL, DEFAULT_OUTPUT_PATH, force=args.force)
    except httpx.HTTPStatusError as exc:
        print(
            f"Download failed: server returned {exc.response.status_code} for {exc.request.url}",
            file=sys.stderr,
        )
        sys.exit(1)
    except httpx.RequestError as exc:
        print(
            f"Download failed: network error ({exc}). Check your internet connection.",
            file=sys.stderr,
        )
        sys.exit(1)


if __name__ == "__main__":
    main()
