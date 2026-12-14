# ECB Hawk/Dove Monitor

## What this project is
A learning project, built step by step, that analyses European Central Bank communication against macroeconomic data.

- **Data:** the ECB speeches dataset (one CSV with every speech by Executive Board members, `|` separator, UTF-8, CRLF line endings) from https://www.ecb.europa.eu/press/key/html/downloads.en.html, plus macro time series (HICP inflation, ECB policy rates) from the ECB Data Portal API.
- **Final shape (built over several weeks, NOT all now):**
  1. FastAPI backend + PostgreSQL (pgvector image) running in Docker
  2. React + TypeScript frontend: chart of inflation/rates with a timeline of speeches, speech search and reader
  3. Dockerfile + GitHub Actions CI (lint, tests, Docker image build)
  4. Embeddings + semantic/hybrid search over speeches (pgvector later), RAG with citations
  5. A model that scores speeches hawkish/dovish, validated like a bank model (backtest vs rate decisions, stability, documented limitations)
  6. An AI agent chat (LangChain/LangGraph) with tools to read what's on the page, comment on it, and change the UI (filters, date range, series, dark mode)

Design today's code so these later steps fit, but only build what the current task asks for.

## About me
I'm learning: 5 years in model risk management at a bank, Python is rusty, git/bash basics. I'm not supposed to write code by hand, I direct you and review your work. So:
- Explain things to me in Polish; keep code, comments, commit messages and docs in English.
- Work in small steps. After each step, tell me what you did, why, and how I can check that it works myself (exact commands).
- When you make a design decision (schema, library, structure), name the alternatives briefly and say why you chose this one.
- Don't run `git commit` or `git push`. I do the git work myself to practise.
- If something in my request is unclear or a bad idea, say so before building.

## Tooling and conventions
- Python 3.12+, dependencies managed with **uv** (`uv add`, `uv run`). No pip and no requirements.txt.
- **ruff** for linting and formatting, run through **pre-commit** before every commit.
- **pytest** for tests. Tests use a separate database (different `POSTGRES_DB`/`DATABASE_URL`), never the development database.
- Layout: `app/` (FastAPI app, models, db), `scripts/` (download/load data), `tests/`, `data/` (gitignored), `frontend/` (React + TypeScript app).
- Frontend: **npm** (`npm ci`), **ESLint** + **Prettier**, API types generated with `npm run generate:api` (never edit `src/api/schema.d.ts` by hand).
- Secrets (e.g. API keys) go in `.env`, which is gitignored. Commit a `.env.example` instead.
- Database access through SQLModel. Loader scripts must be idempotent: running one twice must not duplicate rows.
- Type hints everywhere. Keep functions small and readable, since I need to understand them.

## Current status

**Done:**
- Project scaffolding (uv app layout, ruff + pre-commit, pytest, `.env`/`.env.example`, `docker-compose.yml`).
- `scripts/download_speeches.py`: idempotent download of the ECB speeches CSV (`--force` to re-download).
- Speeches pipeline: `app/models.py` (`Speech`, `Speaker`, many-to-many via `SpeechSpeaker`), `scripts/load_speeches.py` (idempotent CSV loader, natural key `date+speakers_raw+title`, skips malformed rows, infers missing speakers from title/subtitle against already-known speaker names only, flags provenance via `SpeechSpeaker.source` = `"csv"` / `"inferred_from_text"`).
- FastAPI: `GET /health` (real DB check, not a fake OK), `GET /speeches` (filters: speaker/date range/text search, pagination), `GET /speeches/{id}`, `GET /speakers` (aggregated via one `GROUP BY` query, no N+1).
- Macro data pipeline: `app/models.py` (`SeriesDefinition`, `Observation`, composite PK `series_key+date`), `scripts/load_series.py` (idempotent upsert against the ECB Data Portal API: HICP inflation + deposit facility rate), `GET /series`, `GET /series/{key}` (date range filter).
- Tests: `pytest` with a separate `ecb_monitor_test` database (same Postgres container), unit tests for pure parsing functions, integration tests for all endpoints and loader idempotency.
- Docker: multi-stage `Dockerfile` (uv builder stage installs deps from `uv.lock` without dev deps, deps layer before code layer; slim runtime stage without uv, non-root user `app` uid 1000), `.dockerignore` (no `.env`, `.venv`, `data/`, `.git`, caches, tests), compose `api` service (waits for healthy `db`, port 8000, healthcheck on `/health`, `./data` bind-mounted). Loaders run in containers via `docker compose run --rm api python scripts/<loader>.py`.
- CI: `.github/workflows/ci.yml` on push/PR to `main`. Jobs: `lint` (`ruff check` + `ruff format --check` via `uv run`, setup-uv with cache), `test` (pytest against a `pgvector/pgvector:pg17` service container, `DATABASE_URL`/`TEST_DATABASE_URL` set in the job `env`), `frontend` (Node from `.nvmrc`, `npm ci`, ESLint, Prettier check, type check, build), `docker` (buildx build of the api image, no push, GHA layer cache; `needs: [lint, test]`). CI status badge at the top of README.
- CORS: `CORSMiddleware` with origins from `CORS_ORIGINS` (`app/config.py`, default `http://localhost:5173`), GET only, tested in `tests/test_cors.py`.
- Frontend (`frontend/`, Vite + React + TypeScript, React Router): `/` speech list (filters: speaker/date range/word, pagination, loading/error/empty states) and `/speeches/:id` speech reader. `src/api/client.ts` is the only place calling `fetch`; `src/hooks/useApi.ts` wraps `fetch` + `useEffect` with request cancellation.

**Key decisions:**
- **PostgreSQL (pgvector image) in Docker from the start**, not SQLite first — needed later for embeddings anyway, avoids a migration mid-project.
- **Speakers as a separate table + many-to-many relation**, not a plain text column — needed for `GET /speakers` and future per-speaker hawkish/dovish scoring.
- **Test database = separate database in the same Postgres container** (not SQLite, not testcontainers) — same SQL dialect as production, maps directly onto a GitHub Actions `services: postgres` block later.
- Idempotency everywhere via natural keys, not surrogate-only tables: speeches on `(date, speakers_raw, title)`, observations on `(series_key, date)`.
- **Container `DATABASE_URL` built in `docker-compose.yml`** from the `POSTGRES_*` variables with host `db` (Compose service name) and port 5432; `.env` keeps the `localhost` URL for scripts/tests on the host. No app code change: `load_dotenv` does not override variables already set, and `.env` is not in the image.
- **Multi-stage image** (uv builder → `python:3.12-slim-trixie` runtime): modest size gain today, but no uv/cache at runtime and room for build tools later (embeddings deps). Both stages on Debian trixie (uv's versioned images no longer ship bookworm tags).
- Schema changes so far handled by `drop_all`/`create_all` + reload from source (CSV/API) — fine while everything is reproducible from source; proper Alembic migrations will be needed once the DB holds non-reproducible data (e.g. expensive hawkish/dovish scores) or runs in more than one environment.
- **CI tests run on the runner against a Postgres service container**, not `docker compose` in CI — mirrors the local setup (`localhost:5432`, separate test DB created by `conftest.py`), no code changes. The CI DB password is a plain value in the workflow (throwaway container), GitHub Secrets are reserved for real keys.
- **ruff runs via `uv run` (version pinned in `uv.lock`)**, not a separate ruff action — one ruff version locally, in pre-commit and in CI (keep the pre-commit `rev` in step with `uv.lock`). `uv sync --locked` makes CI fail on a stale lockfile.
- **CORS allowlist, never `"*"`** — least privilege; matters once the API triggers paid LLM calls.
- **API types generated from FastAPI's OpenAPI schema** (`openapi-typescript`, output committed) — `app/schemas.py` stays the single source of truth. TypeScript is pinned to 5.9 because the generator requires `^5`.
- **Filters and page live in the URL**, not in component state — Back/refresh/shared links work, and the future AI agent can change filters by changing the URL.
- **Plain `fetch` + `useEffect` first** (to learn the basics); consider TanStack Query when the chart and the list start sharing data.
- **CSS Modules + CSS variables**, not Tailwind or a component library — plain CSS, no extra dependency, variables prepare for dark mode.
- **Speech paragraphs are split in the frontend** on runs of 2+ spaces (the CSV has no line breaks) — a display heuristic, stored data stays unchanged.

**Next:** chart of inflation and policy rates with a timeline of speeches. Not done yet: frontend tests, frontend in Docker, CI check that the generated API types are up to date.
