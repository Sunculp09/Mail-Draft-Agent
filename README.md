# SignalDraft

SignalDraft researches a named B2B prospect using public web results and prepares a source-grounded first-contact email for a person to review. It never sends email. The human can edit, copy, save, and mark a draft reviewed.

## What a run does

1. Validates the prospect name and company.
2. Uses Groq to plan three focused public-web searches.
3. Uses Tavily Search to collect dated source links and relevant text.
4. Uses Groq to select candidate evidence and write a concise email.
5. Checks each evidence quote against the actual Tavily result text, then asks Groq to audit factual claims in the draft against that evidence.
6. If a quote fails or the audit flags a claim, shows a generic draft and marks the run as needing more research.
7. Saves the full research record and editable draft to the configured database.

The web interface shows progress as the run executes, keeps links and quotes next to the draft, and includes saved run history. Search excerpts and the submitted prospect brief are sent to Tavily and Groq for processing. Do not submit sensitive or confidential prospect information.

## Local setup

Use Python 3.11 or newer. Create `.env` from `.env.example`, add your own Groq and Tavily API keys, and keep `.env` private.

```powershell
uv sync
uv run uvicorn --app-dir src day25.main:app --reload
```

Open `http://127.0.0.1:8000`. Local runs are stored in `data/outreach.db` unless `DATABASE_PATH` is set.

## Prepared case study demo runs

See [DEMO_RUNS.md](DEMO_RUNS.md) for the repeatable happy-path fixture, four realistic edge cases, expected outcomes, and a five-minute demo outline. From this folder, run the offline scenario checks with:

```powershell
uv run python scripts/run_demo_scenarios.py
```

This runner uses controlled provider fixtures to exercise the real research workflow without calling Groq or Tavily. Run the browser app separately with valid API keys to demonstrate live public research.

## Deploy to Render

The included `render.yaml` defines a public Render Web Service and a free Render Postgres database. Connect the Git repository containing this folder to Render and deploy the Blueprint. Render will request the secret values marked `sync: false`:

- `GROQ_API_KEY`
- `TAVILY_API_KEY`
The Blueprint connects `DATABASE_URL` to the database. Do not put secrets in `render.yaml` or commit `.env`.

## Deploy to Vercel

Vercel runs this FastAPI app as a Python Function. The `pyproject.toml` entrypoint and `vercel.json` configuration select the app, Singapore function region, and a five-minute maximum function duration for streaming research runs. Import this repository with the repository root as the Vercel project root.

Set these Vercel environment variables for Production:

- `ENVIRONMENT=production`
- `GROQ_API_KEY`
- `TAVILY_API_KEY`
- `DATABASE_URL` — use the Render Postgres **external** connection URL with `sslmode=require`, because Vercel is outside Render's private network.

The Vercel and Render deployments can use the same database, so their draft history is shared. The public app has no login: anyone with its URL can create, view, and edit drafts.

The free Render web service sleeps after 15 minutes without traffic and can take about a minute to wake. Free Render Postgres databases expire 30 days after creation; for longer-lived draft history, select a paid Render database before launch. Render's free web service has an ephemeral filesystem, so the application requires a database URL in production rather than storing its SQLite database on that filesystem. The Blueprint uses free plans and therefore has those limits. The app is public: visitors can create drafts and access the shared draft history.

## Configuration

| Variable | Purpose |
|---|---|
| `GROQ_API_KEY` | Groq API credential |
| `TAVILY_API_KEY` | Tavily Search API credential |
| `GROQ_MODEL` | Optional model override; defaults to `openai/gpt-oss-120b` |
| `DATABASE_URL` | PostgreSQL connection URL for Render or another database |
| `DATABASE_PATH` | Optional local SQLite file path |
| `ENVIRONMENT` | Set to `production` on Render to require PostgreSQL configuration |

## Safety and current limits

- The app has no email-sending integration or send endpoint.
- It keeps source URLs, dates, provider excerpts, and exact quotes with saved drafts.
- A quote must match the selected source text before it is treated as evidence; an LLM audit is an additional check, not a guarantee that every nuance is correct.
- Prepared edge cases include no public results, a model quote that does not match its source, a claim the audit cannot verify, an invalid company URL, and an unavailable search/LLM provider.
- Search coverage depends on public sources returned by Tavily. Missing or weak evidence is surfaced rather than filled in with invented personalization.
- The app is publicly accessible; anyone with the link can create, view, and edit drafts in the shared workspace.
- Database tables are created automatically on startup. For schema changes after launch, add a migration workflow before changing the production schema.
