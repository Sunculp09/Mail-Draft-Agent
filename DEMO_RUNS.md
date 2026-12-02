# SignalDraft demo runs

Use this run sheet for the case study demo. The sample company, person, and source below are fictional fixtures on the reserved `.example` domain. They are safe for deterministic offline demonstrations and must not be described as real research.

## Start the local app

From `week6/day25`, make sure `.env` contains working `GROQ_API_KEY` and `TAVILY_API_KEY` values. Start the real provider-backed app with:

```powershell
uv run uvicorn --app-dir src day25.main:app --reload
```

Open `http://127.0.0.1:8000`. The dashboard runs use live Groq and Tavily credentials. The offline scenario runner below uses controlled provider responses and does not call either service.

## Demo input

Use this same prospect brief for the happy path and all four deterministic cases:

| Field | Value |
|---|---|
| Prospect name | Jordan Lee |
| Company | Northstar Analytics |
| Tone | Professional |

Fixture source for the happy path:

- Title: Northstar Analytics careers update
- URL: `https://northstar.example/news/finance-operations`
- Date: 2026-10-15
- Exact quote: “Northstar Analytics is expanding its finance operations team this quarter.”

## Run the prepared scenarios

From `week6/day25`, run:

```powershell
uv run python scripts/run_demo_scenarios.py
```

The command executes the real `_run_research` workflow with deterministic provider fixtures and checks the outputs. It does not save the fixture runs in the app database. Expected results:

| Order | Scenario | Expected behavior |
|---|---|---|
| 1 | Happy path: source-backed draft | Status is `ready_for_review`; the exact quote and source link accompany the draft. |
| 2 | No public results | Status is `needs_more_research`; no evidence is claimed and a generic draft is returned. |
| 3 | Model quote does not match source | The quote is rejected; the draft falls back to generic and shows no verified fact. |
| 4 | Audit rejects unsupported personalization | The generic draft replaces the rejected personalization; independently quote-checked source evidence remains visible for human review. |
| 5 | Search provider timeout | A safe retry message is returned; provider details and stack traces are not exposed. |

All five lines should show `PASS`. Do not present these fixture responses as live searches. To demonstrate the actual app, run a separate provider-backed brief in the browser and show its real source links and exact quotes.

## What to narrate

1. Enter the prospect brief and start research. Point out the live workflow stages.
2. Open the generated source, compare the exact quote, and explain why the draft is grounded in that evidence.
3. Edit and save the draft. Show that it appears in history and is marked reviewed; it is never sent automatically.
4. Run the prepared scenarios in the terminal. Explain that no results, a quote mismatch, rejected personalization, and provider downtime each produce a safe and visible outcome.

## Five-minute recording outline

- **0:00–0:30:** State the operational problem and what SignalDraft returns.
- **0:30–2:30:** Run the provider-backed happy path in the browser; show stages, sources, evidence, and draft.
- **2:30–3:30:** Edit and save the draft; show run history and the human review boundary.
- **3:30–4:40:** Run `scripts/run_demo_scenarios.py`; briefly explain the four edge-case results.
- **4:40–5:00:** Summarize limits: research depends on public search results; weak or rejected evidence does not become personalized copy; there is no auto-send.

Before recording or interviewing, verify the two API keys work, use a non-sensitive prospect brief, and rehearse the browser run. Provider search results can vary; the fixture runner is the repeatable edge-case demonstration.
