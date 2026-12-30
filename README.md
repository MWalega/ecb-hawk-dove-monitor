# ECB Hawk/Dove Monitor

[![CI](https://github.com/MWalega/ecb-hawk-dove-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/MWalega/ecb-hawk-dove-monitor/actions/workflows/ci.yml)

Analysing European Central Bank (ECB) communication against macroeconomic data.

> **Status:** early stage. What exists today is a data pipeline, a read-only REST API
> (speeches, speakers, inflation and policy-rate series) and a React frontend with a chart of
> inflation and the deposit facility rate next to a timeline of speeches, plus a speech list
> and reader, with a GitHub Actions CI pipeline. There is no hawkish/dovish model yet; see
> [Roadmap](#roadmap).

## Overview and motivation

Central bank speeches move expectations before rate decisions do. This project collects every
speech by members of the ECB Executive Board and places it next to the data the ECB itself
reacts to: euro area HICP inflation and the deposit facility rate. The goal is to be able to ask
questions such as "how did the tone of ECB speeches change as inflation rose in 2021–2022, and
did it lead or lag the rate decisions?"

The author has five years of experience in model risk management at a bank. That background
shapes the plan for the project: the eventual hawkish/dovish scoring model is meant to be
validated the way a bank validates a model (backtesting against actual rate decisions,
stability checks, documented limitations), and the data pipeline already records data quality
issues and provenance instead of hiding them (see [Data quality notes](#data-quality-notes)).

## Tech stack and architecture

- **Python 3.12+**, dependencies and virtualenv managed with [uv](https://docs.astral.sh/uv/)
- **FastAPI**: read-only REST API
- **SQLModel** (SQLAlchemy + Pydantic): table models and database access
- **PostgreSQL 17** (`pgvector/pgvector:pg17` image) running in **Docker Compose**
- **Docker**: multi-stage `Dockerfile` for the API (built with uv from `uv.lock`, runs as a
  non-root user); Compose runs it as the `api` service next to `db`
- **pytest**: unit and integration tests against a separate test database
- **ruff** (lint and format), run through **pre-commit**
- **React 19 + TypeScript**, built with **Vite**; React Router for pages, **Tailwind CSS
  v4** and **shadcn/ui** (on Base UI) for styling and controls, **ECharts** for the chart, ESLint
  and Prettier for code quality, API types generated from OpenAPI
- **GitHub Actions** CI: lint, tests against a Postgres service container, frontend checks,
  Docker image build

```
 ECB speeches CSV ──► scripts/download_speeches.py ──► data/all_ECB_speeches.csv
                                                            │
                                                            ▼
                                                scripts/load_speeches.py ──┐
                                                                           ▼
 ECB Data Portal API ─────────────────────────► scripts/load_series.py ──► PostgreSQL (Docker)
                                                                           ▲
                                                                           │ SQLModel
                                                               FastAPI (app/main.py) ◄── React frontend (frontend/),
                                                                                        other HTTP clients
```

The loader scripts are idempotent: running one twice does not duplicate rows. Speeches use the
natural key `(date, speakers_raw, title)` and observations use `(series_key, date)`.

Repository layout:

| Path       | Contents                                                                    |
|------------|-----------------------------------------------------------------------------|
| `app/`     | FastAPI app (`main.py`), table models (`models.py`), response schemas (`schemas.py`), engine/session (`db.py`), settings (`config.py`) |
| `scripts/` | Download and load scripts for speeches and macro series                     |
| `tests/`   | pytest unit and integration tests, plus fixtures                            |
| `frontend/` | React + TypeScript app: `src/pages/` (one file per view), `src/components/` (`ui/` holds the shadcn/ui components), `src/theme/` (light/dark theme), `src/hooks/`, `src/api/` (API client and generated types), `src/dashboard/` (chart view state and pure data transforms, with Vitest tests) |
| `data/`    | Downloaded source files (gitignored, not committed)                         |
| `Dockerfile`, `.dockerignore`, `docker-compose.yml` | API image and the `db` + `api` services |
| `.github/workflows/ci.yml` | CI pipeline (GitHub Actions) |

Database tables: `speech`, `speaker`, `speech_speaker` (many-to-many link with a `source`
provenance column), `series_definition`, `observation`.

## Data sources

| Data | Source | Used for |
|------|--------|----------|
| Speeches by ECB Executive Board members (one `\|`-separated UTF-8 CSV) | [ECB speeches dataset](https://www.ecb.europa.eu/press/key/html/downloads.en.html), file [`all_ECB_speeches.csv`](https://www.ecb.europa.eu/press/key/shared/data/all_ECB_speeches.csv) | `speech`, `speaker` tables |
| HICP, overall index, annual rate of change, euro area (monthly) | [ECB Data Portal](https://data.ecb.europa.eu/), series `HICP.M.U2.N.000000.4D0.ANR`, via the ECB Data Portal API (`https://data-api.ecb.europa.eu/service/data`) | `observation` table |
| ECB deposit facility rate (daily) | ECB Data Portal, series `FM.D.U2.EUR.4F.KR.DFR.LEV` | `observation` table |

**Terms of use.** The source data is not redistributed in this repository; the scripts download
it from the ECB on your machine.

- The speeches dataset page refers to the copyright section of the
  [ECB disclaimer](https://www.ecb.europa.eu/services/disclaimer/html/index.en.html). In short:
  information from the ECB website may be used freely, provided it is reproduced accurately and
  the ECB is cited as the source; modifications must be stated explicitly; documents that bear
  the name of their authors need prior authorisation for reproduction. Read the page itself for
  the binding wording. The dataset page suggests a citation of the form: *European Central Bank. (25 October
  2019). Speeches dataset. Retrieved from: https://www.ecb.europa.eu/press/key/html/downloads.en.html.*
- The ECB Data Portal has its own [terms of use](https://data.ecb.europa.eu/help/terms-use).
  *TODO:* this page was unavailable (HTTP 503) when this README was written, so its conditions
  are not summarised here yet. Check them before reusing the statistical data.

## Quickstart

There are two ways to run the project:

- **[Everything in Docker](#option-a-everything-in-docker)**: database, API and loaders all run
  in containers. Only Docker is needed.
- **[Local development with uv](#option-b-local-development-with-uv)**: only the database runs
  in Docker; the API, loaders and tests run on your machine. Needed for running tests and for
  development.

Both options give you the API. The [frontend](#frontend) runs on your machine with Node.js and
works with either of them.

### Option A: everything in Docker

Requirements: Docker with Compose v2, git, ports `5432` and `8000` free.

```bash
git clone https://github.com/MWalega/ecb-hawk-dove-monitor.git
cd ecb-hawk-dove-monitor
cp .env.example .env
mkdir -p data                  # create it yourself, so Docker does not create it owned by root

docker compose up -d --build   # builds the API image, starts db, then api once db is healthy
docker compose ps              # both services should show "(healthy)"
```

Load the data with the same image (one-off containers, removed afterwards with `--rm`):

```bash
docker compose run --rm api python scripts/download_speeches.py
docker compose run --rm api python scripts/load_speeches.py
docker compose run --rm api python scripts/load_series.py
```

Then check the API:

```bash
curl http://localhost:8000/health      # {"status":"ok","database":"connected"}
docker compose logs -f api             # follow the API logs (Ctrl+C to stop following)
docker compose down                    # stop everything (data stays in the db_data volume)
```

Notes:

- The loaders write the CSV to `./data` on your machine (bind mount `./data:/app/data`), so both
  options share the same downloaded file.
- The container runs as user `app` with uid 1000. On Linux, if your own uid is not 1000
  (`id -u`), the container may not be able to write to `./data`.
- **Database host.** `DATABASE_URL` in `.env` points at `localhost`, which is right for
  programs running on your machine. Inside the `api` container `localhost` means the container
  itself, where no database is listening. Compose therefore sets a different `DATABASE_URL` for
  `api`, built from the same `POSTGRES_*` variables but with host `db` (the service name, which
  Compose resolves to the database container) and port `5432` (the container port, regardless
  of `POSTGRES_PORT`).
- Tests are not part of the image (no dev dependencies); run them with option B.
- After changing code, rebuild with `docker compose up -d --build`. Dependency layers are
  cached, so only the code layer is rebuilt unless `uv.lock` changed.

### Option B: local development with uv

#### Requirements

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose v2 (`docker compose`)
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (it installs Python 3.12 if you
  do not have it)
- git
- Port `5432` free on localhost (or see the note below)

#### 1. Clone and configure

```bash
git clone https://github.com/MWalega/ecb-hawk-dove-monitor.git
cd ecb-hawk-dove-monitor
cp .env.example .env
```

`.env` holds the database credentials used by both Docker Compose and the app. The defaults
work locally; change `POSTGRES_PASSWORD` if you like, but then change it in `DATABASE_URL` and
`TEST_DATABASE_URL` too.

> If port 5432 is already taken, set `POSTGRES_PORT` to another port (e.g. `5433`) and use the
> same port in `DATABASE_URL` and `TEST_DATABASE_URL`.

#### 2. Install dependencies

```bash
uv sync
```

#### 3. Start the database

```bash
docker compose up -d db
docker compose ps        # wait until the db service shows "(healthy)"
```

#### 4. Download and load the data

```bash
uv run python scripts/download_speeches.py   # ~56 MB into data/; skips if already present (--force to re-download)
uv run python scripts/load_speeches.py       # creates tables, loads speeches and speakers
uv run python scripts/load_series.py         # fetches HICP and deposit facility rate from the ECB Data Portal API
```

Expected output on a first run (counts grow as the ECB publishes new data):

```
Loaded 3098 speeches, created 28 new speakers (9 with speaker inferred from title/subtitle).
Skipped 0 already-loaded speeches, 1 malformed rows.
HICP.M.U2.N.000000.4D0.ANR: inserted 359, updated 0, unchanged 0.
FM.D.U2.EUR.4F.KR.DFR.LEV: inserted 10201, updated 0, unchanged 0.
```

Running the loaders a second time inserts nothing (`Loaded 0 speeches`, `inserted 0`), which is
how you can check idempotency yourself.

#### 5. Run the API

```bash
uv run fastapi dev app/main.py
```

In a second terminal:

```bash
curl http://localhost:8000/health
# {"status":"ok","database":"connected"}
```

Interactive API docs (Swagger UI) are at http://localhost:8000/docs.

#### 6. Run the tests

The database container must be running. Tests use a separate database, `ecb_monitor_test`
(from `TEST_DATABASE_URL`), which is created automatically on first run; they never touch the
development database.

```bash
uv run pytest
```

#### 7. (For contributors) enable the pre-commit hooks

```bash
uv run pre-commit install           # run ruff on every commit
uv run pre-commit run --all-files   # run the hooks once by hand
```

#### 8. Continuous integration

Every push and pull request to `main` runs `.github/workflows/ci.yml` on GitHub Actions:

| Job      | What it does                                                                        |
|----------|-------------------------------------------------------------------------------------|
| `lint`   | `ruff check` and `ruff format --check` (ruff version from `uv.lock`)                |
| `test`   | `pytest` against a `pgvector/pgvector:pg17` service container; the test database is created by `tests/conftest.py` |
| `frontend` | ESLint, Prettier check, TypeScript type check, Vitest unit tests and production build of `frontend/` |
| `docker` | Builds the API image (not pushed to any registry); runs only if `lint` and `test` pass |

To reproduce CI locally:

```bash
uv sync --locked
uv run ruff check . && uv run ruff format --check .
uv run pytest
docker build -t ecb-hawk-dove-monitor-api:ci .
(cd frontend && npm ci && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build)
```

### Frontend

Requirements: [Node.js](https://nodejs.org/) 26 (the version in `frontend/.nvmrc`; with nvm, run
`nvm install` inside `frontend/`) and the API running on port 8000 (option A or B).

```bash
cd frontend
cp .env.example .env     # VITE_API_URL, the address of the API
npm ci                   # install the exact versions from package-lock.json
npm run dev              # http://localhost:5173, Ctrl+C to stop
```

What is there today:

- `/` (tab **Chart**): HICP inflation (monthly line) and the ECB deposit facility rate (step
  line) on one percent axis, with the 2% inflation target. Below it, a timeline of speeches
  with one lane per speaker, sharing the chart's time axis. Hover a marker for the date,
  speakers and title; click it to open the speech.
  - Controls: date range (presets *Whole period*, *Last 5 years*, *2022–2023*, or two dates),
    which series to show, and which speakers get a lane. The default is the current Executive
    Board, taken as the six speakers who spoke most recently; *All speakers* shows one combined
    lane with see-through markers.
  - The view is part of the URL, e.g.
    `/?from=2022-01-01&to=2023-12-31&speaker=Christine%20Lagarde&hide=dfr`, so it can be shared.
    Defaults are left out. Parameters: `from`, `to` (`YYYY-MM-DD`), `speakers=all` or
    `speakers=none` or one `speaker=<name>` per speaker, `hide=hicp|dfr`.
  - The full history is loaded once; changing the view only filters it in the browser.
- `/speeches` (tab **Speeches**): list of speeches with filters (speaker, date range, word) and
  pagination. The filters are part of the URL, so a filtered list can be bookmarked or shared.
- `/speeches/<id>`: one speech with its full text. "Back" returns to the chart or the list
  you came from, in the same view.
- **Light and dark theme**: the three buttons in the header follow the system (default), or force
  light or dark. The choice is remembered in the browser; the chart changes colours too.
- **Phone layout** below 640 px: filters are stacked, and the chart puts speaker names above their
  markers to leave more width for the data.

Supported browsers: Chrome/Edge 111, Safari 16.4, Firefox 128 or newer (required by Tailwind v4).

| Command | What it does |
|---------|--------------|
| `npm run dev` | Development server that reloads on save |
| `npm run lint` | ESLint; warnings fail too |
| `npm run format` / `npm run format:check` | Format with Prettier / only check |
| `npm run typecheck` | TypeScript type check |
| `npm test` | Vitest unit tests (once); `npx vitest` keeps watching and reruns on save |
| `npm run build` | Type check and production build into `dist/` |
| `npm run generate:api` | Regenerate `src/api/schema.d.ts` from the running API |

Notes:

- **API types are generated, not written by hand.** After changing `app/schemas.py` or an
  endpoint, restart the API (option A: `docker compose up -d --build`), run
  `npm run generate:api` and commit the result. `npm run typecheck` then shows what to adapt.
- **`VITE_*` variables are public.** They are built into the JavaScript sent to the browser, so
  never put secrets there.
- **CORS.** The API only lets browsers read its responses from the origins listed in
  `CORS_ORIGINS` in the root `.env` (comma-separated, default `http://localhost:5173`). Open the
  app at `localhost`, not `127.0.0.1`: to a browser these are different origins.
- TypeScript is kept at 5.9 because `openapi-typescript` does not support newer versions yet.
- **Dashboard state lives in one place**: `src/dashboard/view.ts` defines the `DashboardView`
  type and how it is read from and written to the URL. Every change goes through
  `applyViewPatch`, which validates it. The future AI agent is meant to read and change the
  screen through this same function.
- **Colours, font and spacing are defined in one place**, `src/index.css`. Colours are CSS
  variables with one set for light (`:root`) and one for dark (`.dark`). Tailwind turns them into
  classes (`--primary` gives `text-primary`), and `src/dashboard/theme.ts` reads the `--chart-*`
  ones for ECharts, which draws on a canvas. Tailwind v4 is configured in this file too; there is
  no `tailwind.config.js`.
- **Theme state** lives in `src/theme/themeStore.ts`: `getThemeState()` reads it and
  `setThemePreference("system" | "light" | "dark")` changes it. It is kept in `localStorage`, not
  in the URL, so a shared link does not force a theme on others. A short script in `index.html`
  sets the theme before the first paint, so a dark page does not flash white.
- **shadcn/ui components are copied into `src/components/ui/`** and are ours to edit; several are
  adapted (sizes, frame and focus colours). `npx shadcn add <name>` adds another one, but check
  `git diff` afterwards: it can overwrite our changes, `src/index.css` included.
- **Contrast** follows WCAG AA in both themes: at least 4.5:1 for text, 3:1 for control frames,
  chart lines and speech markers. Markers are slightly see-through, so check the colour as drawn.
- Known accessibility limits: speech markers cannot be reached with the keyboard (the same
  speeches are in the **Speeches** tab), and over a long period markers merge into bars, so
  choose a shorter range to pick a single one.
- `npm run build` warns that the JavaScript bundle is over 500 kB (about 350 kB gzipped):
  mostly ECharts, plus about 90 kB for the shadcn/ui controls (select, calendar).
- If the page does not match the code, restart `npm run dev`.

## API endpoints

All endpoints are read-only `GET` requests and return JSON.

| Endpoint | Description | Query parameters |
|----------|-------------|------------------|
| `/health` | Checks the database connection; returns 503 if it is unavailable | – |
| `/speakers` | Speakers with speech count and first/last speech date, ordered by count | – |
| `/speeches` | Paginated list of speeches (newest first) with a 240-character snippet | `speaker` (name, case-insensitive substring), `date_from`, `date_to` (`YYYY-MM-DD`), `q` (substring in title or text), `limit` (1–100, default 20), `offset` (default 0) |
| `/speeches/timeline` | All speeches in the range, oldest first, without pagination and without text (id, date, title, speakers), for the chart timeline | `date_from`, `date_to` |
| `/speeches/{id}` | One speech with full text; 404 if it does not exist | – |
| `/series` | Available macro series with metadata | – |
| `/series/{key}` | Observations of one series, ordered by date; 404 for an unknown key | `date_from`, `date_to`, `changes_only` (`true`: only the first observation in the range, each change of value and the last one; about 65 points instead of 10,000 for the daily deposit rate) |

`date_from` later than `date_to` returns 422. Responses over 1 kB are gzip-compressed when the
client asks for it (`Accept-Encoding: gzip`): the full timeline shrinks from about 420 kB to
80 kB.

Examples:

```bash
curl http://localhost:8000/health

curl http://localhost:8000/speakers

curl "http://localhost:8000/speeches?speaker=Lagarde&date_from=2022-01-01&q=inflation&limit=5"

curl http://localhost:8000/speeches/1

curl "http://localhost:8000/speeches/timeline?date_from=2022-01-01&date_to=2023-12-31"

curl http://localhost:8000/series

curl "http://localhost:8000/series/HICP.M.U2.N.000000.4D0.ANR?date_from=2024-01-01&date_to=2024-06-30"

curl "http://localhost:8000/series/FM.D.U2.EUR.4F.KR.DFR.LEV?date_from=2025-06-01&date_to=2025-06-03"

curl "http://localhost:8000/series/FM.D.U2.EUR.4F.KR.DFR.LEV?changes_only=true"
```

Speech ids are assigned at load time, so the speech with id `1` depends on the CSV you loaded.

## Data quality notes

These are known properties and limitations of the data as loaded today. Numbers refer to the
CSV downloaded in late November 2026.

**Empty `speakers` field in the source.** A few rows in the ECB CSV (9 in that download) have an
empty `speakers` column. The loader tries to infer the speaker from the speech's title and
subtitle:

- It only matches against names that already appear as speakers elsewhere in the CSV or in the
  database; it never creates a new speaker from free text.
- It assigns a speaker only if **exactly one** known name appears in the title/subtitle. With
  zero or several matches the speech is loaded without a speaker, and the loader prints it in a
  list of unmatched speeches.
- Inferred links are flagged in the database: `speech_speaker.source = 'inferred_from_text'`
  instead of the default `'csv'`. The original empty value is kept in `speech.speakers_raw`.
- The provenance flag is **not yet exposed in the API**: `/speeches` and `/speakers` count
  inferred and CSV-provided speakers the same way. To inspect it, query the database:

  ```bash
  docker compose exec db psql -U ecb_monitor -d ecb_monitor \
    -c "SELECT source, count(*) FROM speech_speaker GROUP BY source;"
  ```

**Malformed rows are skipped.** Rows that have fewer fields than the header (1 in that download)
are skipped and counted in the loader output (`N malformed rows`); they are not repaired.

**Other known limitations:**

- Some speeches have an empty `contents` field in the source (172 in that download). They are
  loaded with `contents = NULL`; they can be found by title but not by text.
- Speaker names are taken as written in the CSV. There is no normalisation, so a spelling change
  in the source would create a second speaker.
- The speeches loader only inserts. If the ECB corrects the title or speakers of an existing
  speech, the corrected row is loaded as a new speech and the old one stays.
- The series loader inserts and updates observations but never deletes ones that disappear from
  the API.
- The source text of speeches has no line breaks. The frontend starts a new paragraph wherever
  there are two or more spaces in a row, so paragraphs are approximate.
- HICP comes from the ECB's `HICP` dataflow. The older `ICP` series
  (`ICP.M.U2.N.000000.4.ANR`) stopped at December 2025, when the ECOICOP 2 classification came
  in. The new series covers 1997 onwards, but its history differs from the old one by 0.1 pp
  in 24 months. If a database still holds the old series, the loader leaves it there: it is
  no longer used.
- Observations are stored with the start date of their period: monthly HICP values are dated on
  the first day of the month. The chart draws them there too (the usual convention, e.g. on the
  ECB Data Portal), so the HICP line ends on the first day of the latest published month: the
  November value is the point on 1 November, and the rest of that month has no line. The
  latest month is usually the one before last, because Eurostat publishes HICP after the month
  ends.
- `q` in `/speeches` is a case-insensitive substring match (SQL `ILIKE`), not full-text search:
  no stemming and no relevance ranking.
- `changes_only` keeps the days on which the stored daily deposit rate changes. These are the
  dates a new rate took effect, not the dates of the Governing Council decisions, which come
  a few days earlier.
- The chart's "current Executive Board" is worked out from the data (the six speakers with the
  most recent speech), not from an official list. A member who has just left stays in it
  until their successor gives a speech. As of December 2026 it matches the actual Board.
- Schema changes are currently handled by dropping and recreating tables and reloading from the
  source. There are no database migrations (Alembic) yet.

## Roadmap

Planned, **not implemented yet**:

1. **Embeddings and semantic search**: speech embeddings stored with pgvector, semantic and
   hybrid search, and retrieval-augmented answers with citations to specific speeches.
2. **Hawkish/dovish model**: a model that scores speeches on a hawkish–dovish scale, validated
   like a bank model: backtest against actual rate decisions, stability analysis and documented
   limitations.
3. **AI agent**: a chat agent (LangChain/LangGraph) with tools to read what is on the page,
   comment on it and change the UI (filters, date range, series, dark mode).
