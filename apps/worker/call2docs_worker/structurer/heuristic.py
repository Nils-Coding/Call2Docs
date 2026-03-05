"""Heuristic-based meeting structuring (baseline fallback when no LLM is available).

Extracts summaries, decisions, todos, and keywords from raw transcript text
using regex patterns and simple NLP heuristics. This provides a reasonable
baseline and a clear interface for future LLM-based extraction.
"""

from __future__ import annotations

import re
from collections import Counter

from call2docs_worker.schemas import DecisionItem, MinutesSummary, TodoItem, TranscriptSegment

DECISION_PATTERNS = [
    re.compile(r"(?:we\s+)?decided?\s+(?:to\s+)?(.+)", re.IGNORECASE),
    re.compile(r"(?:let'?s|we(?:'ll|\s+will|\s+should))\s+(?:go\s+with\s+)?(.+)", re.IGNORECASE),
    re.compile(r"entscheidung[:\s]+(.+)", re.IGNORECASE),
    re.compile(r"(?:wir\s+)?(?:machen|nehmen|entscheiden)\s+(?:uns\s+für\s+)?(.+)", re.IGNORECASE),
    re.compile(r"decision[:\s]+(.+)", re.IGNORECASE),
]

# Each pattern returns (text, owner?) or (owner, text).
# The _extract_todos function handles each pattern type explicitly.
_TODO_LABELED = re.compile(
    r"(?:todo|action\s*item|aufgabe|task)[:\s]+(.+?)(?:\s*[-–]\s*(\w+))?$",
    re.IGNORECASE,
)
_TODO_VERB = re.compile(r"(\w+)\s+(?:will|soll|muss|should|needs?\s+to)\s+(.+)", re.IGNORECASE)
_TODO_POLITE = re.compile(r"(?:bitte|please)\s+(\w+)[,:\s]+(.+)", re.IGNORECASE)

STOPWORDS = {
    "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
    "have", "has", "had", "do", "does", "did", "will", "would", "could",
    "should", "may", "might", "shall", "can", "and", "but", "or", "nor",
    "not", "so", "for", "yet", "to", "of", "in", "on", "at", "by", "with",
    "from", "that", "this", "it", "its", "they", "them", "we", "you", "he",
    "she", "der", "die", "das", "ein", "eine", "und", "oder", "aber",
    "ich", "du", "er", "sie", "wir", "ihr", "es", "ist", "sind",
    "nicht", "auch", "dann", "wenn", "wie", "man", "noch", "schon",
    "ja", "nein", "okay", "also", "halt", "eben", "mal", "da",
}  # fmt: skip


def extract_structure(
    segments: list[TranscriptSegment],
    project: str,
    session_id: str,
    date: str,
) -> tuple[MinutesSummary, list[TodoItem], list[DecisionItem]]:
    """Extract structured meeting minutes from transcript segments."""
    full_text = " ".join(s.text for s in segments)
    sentences = _split_sentences(full_text)

    decisions = _extract_decisions(sentences)
    todos = _extract_todos(sentences)
    keywords = _extract_keywords(full_text)
    bullet_points = _build_summary(sentences, max_points=7)

    summary = MinutesSummary(
        session_id=session_id,
        project=project,
        date=date,
        bullet_points=bullet_points,
        keywords=keywords,
    )

    return summary, todos, decisions


def _split_sentences(text: str) -> list[str]:
    parts = re.split(r"[.!?]+\s+", text)
    return [s.strip() for s in parts if len(s.strip()) > 10]


def _extract_decisions(sentences: list[str]) -> list[DecisionItem]:
    decisions: list[DecisionItem] = []
    seen: set[str] = set()

    for sentence in sentences:
        for pattern in DECISION_PATTERNS:
            match = pattern.search(sentence)
            if match:
                text = match.group(1).strip().rstrip(".")
                if text.lower() not in seen and len(text) > 5:
                    seen.add(text.lower())
                    decisions.append(
                        DecisionItem(id=len(decisions) + 1, text=text, context=sentence)
                    )
                break

    return decisions


def _extract_todos(sentences: list[str]) -> list[TodoItem]:
    todos: list[TodoItem] = []
    seen: set[str] = set()

    for sentence in sentences:
        text, owner = _match_todo(sentence)
        if text and text.lower() not in seen and len(text) > 5:
            seen.add(text.lower())
            todos.append(TodoItem(id=len(todos) + 1, text=text, owner=owner, done=False))

    return todos


def _match_todo(sentence: str) -> tuple[str | None, str | None]:
    """Try to match a todo pattern. Returns (text, owner) or (None, None)."""
    # Pattern 1: "TODO: do something - Owner"  →  group(1)=text, group(2)=owner
    m = _TODO_LABELED.search(sentence)
    if m:
        text = m.group(1).strip().rstrip(".")
        owner = m.group(2).strip() if m.group(2) and len(m.group(2)) < 20 else None
        return text, owner

    # Pattern 2: "Alice should review the code"  →  group(1)=owner, group(2)=text
    m = _TODO_VERB.search(sentence)
    if m:
        owner_candidate = m.group(1).strip()
        text = m.group(2).strip().rstrip(".")
        owner = owner_candidate if len(owner_candidate) < 20 else None
        return text, owner

    # Pattern 3: "Please Bob, update the docs"  →  group(1)=owner, group(2)=text
    m = _TODO_POLITE.search(sentence)
    if m:
        owner_candidate = m.group(1).strip()
        text = m.group(2).strip().rstrip(".")
        owner = owner_candidate if len(owner_candidate) < 20 else None
        return text, owner

    return None, None


def _extract_keywords(text: str, top_n: int = 15) -> list[str]:
    words = re.findall(r"\b[a-zA-ZäöüÄÖÜß]{4,}\b", text.lower())
    filtered = [w for w in words if w not in STOPWORDS]
    counts = Counter(filtered)
    return [word for word, _ in counts.most_common(top_n)]


def _build_summary(sentences: list[str], max_points: int = 7) -> list[str]:
    """Simple extractive summary: pick the longest/most information-dense sentences."""
    if not sentences:
        return ["No content to summarize."]

    scored = []
    for s in sentences:
        word_count = len(s.split())
        has_numbers = bool(re.search(r"\d", s))
        has_names = bool(re.search(r"[A-Z][a-z]+", s))
        score = word_count + (5 if has_numbers else 0) + (3 if has_names else 0)
        scored.append((score, s))

    scored.sort(key=lambda x: x[0], reverse=True)
    top = scored[:max_points]
    return [s for _, s in top]
