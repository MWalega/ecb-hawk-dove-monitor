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
- Frontend: **npm** (`npm ci`), **ESLint** + **Prettier** (sorts Tailwind classes), **Tailwind CSS v4** with tokens only in `src/index.css`, API types generated with `npm run generate:api` (never edit `src/api/schema.d.ts` by hand).
- Secrets (e.g. API keys) go in `.env`, which is gitignored. Commit a `.env.example` instead.
- Database access through SQLModel. Loader scripts must be idempotent: running one twice must not duplicate rows.
- Type hints everywhere. Keep functions small and readable, since I need to understand them.

## Current status

**Done:**
- Project scaffolding (uv app layout, ruff + pre-commit, pytest, `.env`/`.env.example`, `docker-compose.yml`).
- `scripts/download_speeches.py`: idempotent download of the ECB speeches CSV (`--force` to re-download).
- Speeches pipeline: `app/models.py` (`Speech`, `Speaker`, many-to-many via `SpeechSpeaker`), `scripts/load_speeches.py` (idempotent CSV loader, natural key `date+speakers_raw+title`, skips malformed rows, infers missing speakers from title/subtitle against already-known speaker names only, flags provenance via `SpeechSpeaker.source` = `"csv"` / `"inferred_from_text"`).
- FastAPI: `GET /health` (real DB check, not a fake OK), `GET /speeches` (filters: speaker/date range/text search, pagination), `GET /speeches/timeline` (all speeches in a date range, light form `id/date/title/speakers`, no pagination, speakers via `selectinload`; declared before `/speeches/{id}`), `GET /speeches/{id}`, `GET /speakers` (aggregated via one `GROUP BY` query, no N+1). `GZipMiddleware` for responses over 1 kB. Shared `ensure_valid_range()` for the 422 on reversed date ranges.
- Macro data pipeline: `app/models.py` (`SeriesDefinition`, `Observation`, composite PK `series_key+date`), `scripts/load_series.py` (idempotent upsert against the ECB Data Portal API: HICP inflation `HICP.M.U2.N.000000.4D0.ANR` + deposit facility rate; observations without a value are skipped), `GET /series`, `GET /series/{key}` (date range filter; `changes_only=true` returns first point in range, each value change, last point — one SQL query with `lag`/`lead` window functions).
- Tests: `pytest` with a separate `ecb_monitor_test` database (same Postgres container), unit tests for pure parsing functions, integration tests for all endpoints and loader idempotency.
- Docker: multi-stage `Dockerfile` (uv builder stage installs deps from `uv.lock` without dev deps, deps layer before code layer; slim runtime stage without uv, non-root user `app` uid 1000), `.dockerignore` (no `.env`, `.venv`, `data/`, `.git`, caches, tests), compose `api` service (waits for healthy `db`, port 8000, healthcheck on `/health`, `./data` bind-mounted). Loaders run in containers via `docker compose run --rm api python scripts/<loader>.py`.
- CI: `.github/workflows/ci.yml` on push/PR to `main`. Jobs: `lint` (`ruff check` + `ruff format --check` via `uv run`, setup-uv with cache), `test` (pytest against a `pgvector/pgvector:pg17` service container, `DATABASE_URL`/`TEST_DATABASE_URL` set in the job `env`), `frontend` (Node from `.nvmrc`, `npm ci`, ESLint, Prettier check, type check, Vitest, build), `docker` (buildx build of the api image, no push, GHA layer cache; `needs: [lint, test]`). CI status badge at the top of README.
- CORS: `CORSMiddleware` with origins from `CORS_ORIGINS` (`app/config.py`, default `http://localhost:5173`), GET only, tested in `tests/test_cors.py`.
- Frontend (`frontend/`, Vite + React + TypeScript, React Router), header tabs Chart / Speeches:
  - `/` dashboard (`src/pages/DashboardPage.tsx`): ECharts chart with HICP (line) + deposit facility rate (step line, fetched with `changes_only`) on one % axis, dashed 2% target with end label; below it a speech timeline in a second grid sharing the time axis and crosshair, one lane per selected speaker (default: current Board = 6 most recently active speakers; "all" = one combined see-through lane). Tooltip with date/speakers/title, click opens the speech. Controls (`src/components/DashboardControls.tsx`): date presets + date inputs, series checkboxes (double as legend), speaker picker. Full history fetched once, filtering client-side.
  - `src/dashboard/`: `view.ts` (`DashboardView` type, `parseView`/`serializeView`/`applyViewPatch`, URL params `from`, `to`, `speakers=all|none`, repeated `speaker`, `hide`), `useDashboardView.ts`, `presets.ts`, `series.ts` (series config), `transform.ts` (clip points, value in effect, current Board, lanes, x range), `chartInput.ts` (glue: view + data → chart input), `chartOption.ts` (pure ECharts option builder, tooltips), `theme.ts` (reads `--chart-*` CSS variables, again after a theme change). `chartOption.ts` has a `WIDE` and a `COMPACT` (phone) layout, picked with `src/hooks/useMediaQuery.ts`. `src/components/EChart.tsx`: thin ECharts wrapper (tree-shaken `echarts/core`, ResizeObserver, click handler).
  - `/speeches` speech list (filters: speaker/date range/word, pagination, loading/error/empty states) and `/speeches/:id` speech reader; "Back" goes to where the user came from via `SpeechLinkState { backTo, backLabel }`.
  - Styling: Tailwind CSS v4 classes, tokens in `src/index.css` (`:root` / `.dark` values → `@theme inline` → classes and ECharts). shadcn/ui on Base UI in `src/components/ui/` (button, input, select, popover, calendar), adapted by us. `DateField.tsx`: typed `YYYY-MM-DD` or calendar; checkboxes and `<details>` stay native.
  - Dark mode: `src/theme/` (`theme.ts` pure rules, `themeStore.ts` state, `useTheme.ts` hook), `ThemeToggle.tsx` in the header (system / light / dark), inline script in `index.html` against a white flash.
  - Phone layout below 640 px (`sm:`), visible focus everywhere (`:focus-visible` with `--ring`), WCAG AA contrast in both themes.
  - `src/api/client.ts` is the only place calling `fetch` (path builders via `withQuery`); `src/hooks/useApi.ts` wraps `fetch` + `useEffect` with request cancellation.
  - Vitest (`npm test`, environment `node`) for the pure functions in `src/dashboard/`, `src/theme/` and `src/utils/`.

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
- **Tailwind CSS v4 + shadcn/ui** (replaced CSS Modules) — styles sit next to the markup, one set of tokens, accessible select and calendar. Cost: about 90 kB gzipped more JavaScript. Base UI rather than Radix: shadcn's current default. shadcn names: `muted` and `accent` are backgrounds, `muted-foreground` is grey text, `primary` the blue accent.
- **Theme state = small store outside React** (`getThemeState()` / `setThemePreference(value)`, validates), in `localStorage`, not in the URL: it is a personal preference, so a shared link must not force it. Same contract idea as `DashboardView`: the future agent gets `get_theme` / `set_theme`. Not shadcn's `ThemeProvider`: it works only inside React and sets the class after render, so the chart could read old colours.
- **Chart contrast at least 3:1 as drawn** — markers are see-through (0.85, combined lane 0.6), so check the blended colour. Cost: the combined lane shows density less clearly. Tooltips wrap and the chart box clips overflow; otherwise a tap on a phone widened the page and missed the marker.
- **ECharts** for the chart (chosen over Recharts and uPlot): canvas, so ~3000 markers and daily data stay fast; chart and timeline are two grids of one instance, so axis and crosshair are shared for free. No ECharts legend or dataZoom: they would hold state outside the URL.
- **Dashboard state = `DashboardView` in the URL**, changed only through `applyViewPatch` (validates). This is the contract for the future AI agent: `get_view` returns it as JSON, `set_view(patch)` calls the same function, Back undoes agent changes. No Redux/Zustand.
- **Deposit rate as changes (`changes_only`)**, not ~10k daily points and not a separate decisions table yet (a proper `rate_decisions` table is for the backtest in the model step). Step series are clipped in the frontend so the rate in effect reaches both range edges.
- **"Current Board" derived from data** (6 most recent speakers), not a hand-kept list; documented limitation in README.
- **Speaker colour follows the speaker, not the lane position**: palette slots 3–8 for the 6 most recently active speakers, neutral grey for the rest; series use slots 1–2. Palette from the dataviz skill, light theme darkened for contrast; adjacent slots pass its validator, visible lane labels cover the closest non-adjacent pairs.
- **Tooltip values computed with `valueAt` (latest value on or before the date)**, because ECharts' nearest-point lookup could show the next rate change instead of the rate in effect.
- **HICP from the `HICP` dataflow**, not `ICP`: the old `ICP.M.U2.N.000000.4.ANR` stopped at Dec 2025 (ECOICOP 2 change); the new series covers 1997+ with history revised by ±0.1 pp in 24 months. A DB loaded earlier still holds the unused old series (loader never deletes).
- **Cursor label is one line** (date · series values; one row per value on a phone) and sits below the x-axis labels (`margin`), in the gap above the timeline, so it covers neither dates nor speech markers; the ECharts tooltip is only for speech markers.
- **Speech paragraphs are split in the frontend** on runs of 2+ spaces (the CSV has no line breaks) — a display heuristic, stored data stays unchanged.

**Next:** embeddings + semantic/hybrid search over speeches. Not done yet: frontend in Docker, CI check that the generated API types are up to date, component tests (only pure functions are tested), keyboard access to speech markers, bundle code-splitting (build warns at ~1044 kB / 349 kB gzipped, mostly ECharts).
