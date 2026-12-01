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
- Layout: `app/` (FastAPI app, models, db), `scripts/` (download/load data), `tests/`, `data/` (gitignored).
- Secrets (e.g. API keys) go in `.env`, which is gitignored. Commit a `.env.example` instead.
- Database access through SQLModel. Loader scripts must be idempotent: running one twice must not duplicate rows.
- Type hints everywhere. Keep functions small and readable, since I need to understand them.
