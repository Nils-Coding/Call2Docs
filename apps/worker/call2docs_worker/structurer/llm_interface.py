"""LLM-based meeting structuring interface (future extension point).

This module defines the interface for LLM-based extraction. Currently
not active in the MVP — the heuristic module is used instead.
To enable: implement extract_with_llm and set LLM_PROVIDER in config.
"""

from __future__ import annotations

from call2docs_worker.schemas import DecisionItem, MinutesSummary, TodoItem, TranscriptSegment

SYSTEM_PROMPT = """You are a meeting minutes assistant. Given a transcript, extract:
1. Summary: 5-7 bullet points capturing the key discussion points
2. Decisions: Numbered list of concrete decisions made
3. Todos: Action items with optional owner and deadline
4. Keywords: 10-15 relevant keywords for search

Output JSON matching the provided schema."""


def is_available() -> bool:
    """Check if an LLM backend is configured and available."""
    import os

    provider = os.environ.get("LLM_PROVIDER", "none")
    return provider != "none"


def extract_with_llm(
    segments: list[TranscriptSegment],
    project: str,
    session_id: str,
    date: str,
) -> tuple[MinutesSummary, list[TodoItem], list[DecisionItem]]:
    """Extract structured minutes using an LLM. Not implemented in MVP."""
    raise NotImplementedError(
        "LLM extraction is not yet implemented. Set LLM_PROVIDER=none to use heuristic extraction."
    )
