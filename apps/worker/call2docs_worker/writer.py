"""Artifact writer — saves structured output to files."""

from __future__ import annotations

import json
import logging
from pathlib import Path

from call2docs_worker.schemas import (
    DecisionItem,
    MinutesSummary,
    TodoItem,
    TranscriptSegment,
)

logger = logging.getLogger(__name__)


def write_artifacts(
    session_dir: str,
    segments: list[TranscriptSegment],
    summary: MinutesSummary,
    todos: list[TodoItem],
    decisions: list[DecisionItem],
) -> dict[str, str]:
    """Write all session artifacts to the session directory. Returns file paths."""
    out = Path(session_dir)
    out.mkdir(parents=True, exist_ok=True)

    paths: dict[str, str] = {}

    paths["transcript"] = _write_transcript(out, segments)
    paths["summary"] = _write_summary(out, summary)
    paths["decisions"] = _write_decisions(out, decisions)
    paths["todos"] = _write_todos(out, todos)
    _update_index(out, summary, todos, decisions)

    logger.info("Artifacts written to %s", session_dir)
    return paths


def _write_transcript(out: Path, segments: list[TranscriptSegment]) -> str:
    path = out / "transcript.md"
    lines = ["# Transcript\n"]
    for seg in segments:
        ts = f"[{_format_time(seg.start)} → {_format_time(seg.end)}]"
        speaker = f"**{seg.speaker}**: " if seg.speaker else ""
        lines.append(f"{ts} {speaker}{seg.text}\n")

    path.write_text("\n".join(lines), encoding="utf-8")
    return str(path)


def _write_summary(out: Path, summary: MinutesSummary) -> str:
    path = out / "summary.md"
    lines = [f"# Meeting Summary — {summary.project} ({summary.date})\n"]
    for bp in summary.bullet_points:
        lines.append(f"- {bp}")
    lines.append(f"\n**Keywords:** {', '.join(summary.keywords)}")

    path.write_text("\n".join(lines), encoding="utf-8")
    return str(path)


def _write_decisions(out: Path, decisions: list[DecisionItem]) -> str:
    path = out / "decisions.md"
    lines = ["# Decisions\n"]
    if not decisions:
        lines.append("_No decisions identified._")
    for d in decisions:
        lines.append(f"{d.id}. {d.text}")
        if d.context:
            lines.append(f"   > Context: {d.context}")

    path.write_text("\n".join(lines), encoding="utf-8")
    return str(path)


def _write_todos(out: Path, todos: list[TodoItem]) -> str:
    path = out / "todos.md"
    lines = ["# Action Items / Todos\n"]
    if not todos:
        lines.append("_No action items identified._")
    for t in todos:
        check = "x" if t.done else " "
        owner = f" — @{t.owner}" if t.owner else ""
        deadline = f" (bis {t.deadline})" if t.deadline else ""
        lines.append(f"- [{check}] {t.text}{owner}{deadline}")

    path.write_text("\n".join(lines), encoding="utf-8")
    return str(path)


def _update_index(
    out: Path,
    summary: MinutesSummary,
    todos: list[TodoItem],
    decisions: list[DecisionItem],
) -> None:
    """Merge worker results into the existing index.json without overwriting session metadata."""
    index_path = out / "index.json"
    existing: dict = {}
    if index_path.exists():
        try:
            existing = json.loads(index_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            logger.warning("Could not read existing index.json, creating new one")

    worker_fields = {
        "keywords": summary.keywords,
        "summaryBullets": summary.bullet_points,
        "decisionCount": len(decisions),
        "todoCount": len(todos),
        "status": "completed",
    }
    existing.update(worker_fields)

    index_path.write_text(json.dumps(existing, indent=2, ensure_ascii=False), encoding="utf-8")


def _format_time(seconds: float) -> str:
    mins = int(seconds // 60)
    secs = int(seconds % 60)
    return f"{mins:02d}:{secs:02d}"
