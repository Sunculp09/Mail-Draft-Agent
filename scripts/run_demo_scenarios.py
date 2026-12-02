"""Run deterministic, offline demo scenarios through SignalDraft's real workflow."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from day25 import main  # noqa: E402


PERSON = "Jordan Lee"
COMPANY = "Northstar Analytics"
OFFER = ""
QUOTE = "Northstar Analytics is expanding its finance operations team this quarter."
SOURCE = {
    "title": "Northstar Analytics careers update",
    "url": "https://northstar.example/news/finance-operations",
    "domain": "northstar.example",
    "published_date": "2026-10-15",
    "content": f"Company update: {QUOTE}",
    "score": 0.95,
}


class FakeGroq:
    def __init__(self, **_kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return False


def brief() -> main.ProspectRequest:
    return main.ProspectRequest(
        person_name=PERSON,
        company_name=COMPANY,
        job_title="",
        company_website="",
        offer=OFFER,
        tone="Professional",
    )


def plan() -> dict:
    return {"queries": ["Northstar Analytics finance news", "Jordan Lee Northstar", "Northstar finance hiring"]}


def grounded_draft(exact_quote: str = QUOTE) -> dict:
    return {
        "evidence": [{
            "source_id": "S1",
            "fact": QUOTE,
            "exact_quote": exact_quote,
            "why_relevant": "The role is connected to finance operations.",
            "confidence": "high",
        }],
        "angle": "A public hiring signal may connect to finance operations.",
        "rationale": "The cited company update mentions a finance operations expansion.",
        "subject": "Finance operations at Northstar",
        "body": f"Hi {PERSON},\n\nI saw the company update: {QUOTE} Would a brief conversation about your current priorities be useful?\n\nBest,\n[Your name]",
        "status": "ready_for_review",
    }


async def run_case(name: str, source_result, llm_results, expected_status: str | None, expected_error: str | None = None) -> None:
    if isinstance(source_result, BaseException):
        search_mock = AsyncMock(side_effect=source_result)
    else:
        search_mock = AsyncMock(return_value=source_result)

    saved = []

    def fake_insert(record):
        record = {"id": 900, **record}
        saved.append(record)
        return record

    llm_mock = AsyncMock(side_effect=llm_results)
    with (
        patch.object(main, "_required_keys", return_value=("demo-key", "demo-key")),
        patch.object(main, "AsyncGroq", FakeGroq),
        patch.object(main, "_search", search_mock),
        patch.object(main, "_chat_json", llm_mock),
        patch.object(main, "_insert_run", side_effect=fake_insert),
    ):
        events = [event async for event in main._run_research(brief())]

    decoded = []
    for raw in events:
        if raw.startswith("event: "):
            kind, data = raw.split("\ndata: ", 1)
            decoded.append((kind.removeprefix("event: "), json.loads(data.strip())))
    errors = [data for kind, data in decoded if kind == "error"]
    results = [data for kind, data in decoded if kind == "result"]

    if expected_error:
        assert errors and expected_error in errors[-1]["message"], (name, errors)
        assert not results, (name, results)
        print(f"PASS | {name} | surfaced safe error: {errors[-1]['message']}")
        return

    assert results, (name, errors)
    result = results[-1]
    assert result["status"] == expected_status, (name, result["status"])
    if expected_status == "needs_more_research":
        assert result["subject"] == "A quick introduction", (name, result["subject"])
        if name == "Edge 3: audit rejects unsupported personalization":
            assert result["evidence"], "The independently quote-checked source should remain visible for review"
            assert QUOTE not in result["body"], "Rejected personalization must not remain in the fallback draft"
        else:
            assert not result["evidence"], (name, result["evidence"])
    else:
        assert result["evidence"] and result["sources"], name
        assert result["evidence"][0]["exact_quote"] in result["sources"][0]["content"], name
    assert saved, f"{name}: expected the completed run to be saved"
    print(f"PASS | {name} | status={result['status']} | sources={len(result['sources'])} | evidence={len(result['evidence'])}")


async def main_async() -> None:
    await run_case(
        "Happy path: source-backed draft",
        [SOURCE], [plan(), grounded_draft(), {"supported": True, "unsupported_claims": []}],
        "ready_for_review",
    )
    await run_case(
        "Edge 1: no public results",
        [], [plan()], "needs_more_research",
    )
    await run_case(
        "Edge 2: model quote does not match source",
        [SOURCE], [plan(), grounded_draft("The source says the opposite of this fabricated quote.")],
        "needs_more_research",
    )
    await run_case(
        "Edge 3: audit rejects unsupported personalization",
        [SOURCE],
        [
            plan(),
            grounded_draft(),
            {"supported": False, "unsupported_claims": ["Unsupported claim"]},
            {"subject": "Finance operations at Northstar", "body": grounded_draft()["body"]},
            {"supported": False, "unsupported_claims": ["Unsupported claim"]},
        ],
        "needs_more_research",
    )
    await run_case(
        "Edge 4: search provider timeout",
        httpx.TimeoutException("simulated timeout"), [plan()], None,
        expected_error="timed out",
    )


if __name__ == "__main__":
    asyncio.run(main_async())
