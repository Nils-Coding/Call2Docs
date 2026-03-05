"""Main worker pipeline: transcribe → structure → write artifacts."""

from __future__ import annotations

import logging
import re

from call2docs_worker.schemas import WorkerRequest, WorkerResponse
from call2docs_worker.structurer.heuristic import extract_structure
from call2docs_worker.structurer.llm_interface import is_available as llm_available
from call2docs_worker.transcriber.whisper_transcriber import transcribe
from call2docs_worker.writer import write_artifacts

logger = logging.getLogger(__name__)


def run_pipeline(request: WorkerRequest) -> WorkerResponse:
    """Execute the full transcription and structuring pipeline."""
    try:
        logger.info(
            "Starting pipeline for session %s (project: %s)",
            request.session_id,
            request.project,
        )

        segments = transcribe(
            audio_path=request.audio_path,
            model_name=request.whisper_model,
            device=request.whisper_device,
            compute_type=request.whisper_compute_type,
        )

        if not segments:
            logger.warning("No segments transcribed for session %s", request.session_id)
            return WorkerResponse(
                success=True,
                keywords=[],
                segments=[],
                summary=None,
                todos=[],
                decisions=[],
            )

        date = _extract_date(request.session_id)

        if llm_available():
            logger.info("LLM available but not yet implemented, falling back to heuristics")

        summary, todos, decisions = extract_structure(
            segments=segments,
            project=request.project,
            session_id=request.session_id,
            date=date,
        )

        paths = write_artifacts(
            session_dir=request.session_dir,
            segments=segments,
            summary=summary,
            todos=todos,
            decisions=decisions,
        )

        logger.info("Pipeline completed for session %s", request.session_id)

        return WorkerResponse(
            success=True,
            transcript_path=paths.get("transcript"),
            summary_path=paths.get("summary"),
            decisions_path=paths.get("decisions"),
            todos_path=paths.get("todos"),
            keywords=summary.keywords,
            segments=segments,
            summary=summary,
            todos=todos,
            decisions=decisions,
        )

    except Exception as e:
        logger.exception("Pipeline failed for session %s", request.session_id)
        return WorkerResponse(
            success=False,
            error=str(e),
            keywords=[],
            segments=[],
            summary=None,
            todos=[],
            decisions=[],
        )


_DATE_RE = re.compile(r"(\d{4}-\d{2}-\d{2})")


def _extract_date(session_id: str) -> str:
    """Extract YYYY-MM-DD from a session ID like 'myproject-2025-03-15_1430'."""
    match = _DATE_RE.search(session_id)
    return match.group(1) if match else ""
