# Edge cases

All four core edge cases below are exercised deterministically in `scripts/run_demo_scenarios.py` (see `DEMO_RUNS.md` for demo instructions). Invalid company website URLs are also validated with HTTP 422 before research starts.

## Case 1 — No public results

**Input:** `Jordan Lee` at `Northstar Analytics` (tone: `Professional`), where public search returns no useful results.

**Expected output:** `needs_more_research`; no sources or evidence; neutral introduction draft.

## Case 2 — Model quote does not match source

**Input:** `Jordan Lee` at `Northstar Analytics` (tone: `Professional`), where the source states *"Northstar Analytics is expanding its finance operations team this quarter."*, but the model's `exact_quote` is *"The source says the opposite of this fabricated quote."*

**Expected output:** `needs_more_research`; reject the mismatched quote and fall back to a neutral introduction draft.

## Case 3 — Unsupported personalization claim

**Input:** `Jordan Lee` at `Northstar Analytics` (tone: `Professional`), where a quote-checked source is present, but the factual-claim audit flags an unsupported claim in the draft.

**Expected output:** `needs_more_research`; replace the personalized text with a generic draft while keeping the quote-checked evidence visible for human review.

## Case 4 — Search provider timeout

**Input:** `Jordan Lee` at `Northstar Analytics` (tone: `Professional`), where the public search provider times out (`httpx.TimeoutException`) after the research request starts.

**Expected output:** Surface a safe retry message (`"A research request timed out. Please try again."`) without exposing provider details or stack traces; do not present a completed personalized draft.
