"""Smoke/integration test for the worker pipeline (without real audio)."""

import json
import tempfile
from pathlib import Path
from unittest.mock import patch

from call2docs_worker.pipeline import _extract_date, run_pipeline
from call2docs_worker.schemas import TranscriptSegment, WorkerRequest


def _mock_transcribe(*args, **kwargs) -> list[TranscriptSegment]:
    """Return fake transcript segments for testing without Whisper."""
    return [
        TranscriptSegment(start=0.0, end=5.0, text="We need to decide on the database."),
        TranscriptSegment(start=5.0, end=12.0, text="I think we should use PostgreSQL for this."),
        TranscriptSegment(
            start=12.0,
            end=20.0,
            text="Let's go with PostgreSQL. TODO: Set up the database migration scripts.",
        ),
        TranscriptSegment(
            start=20.0,
            end=28.0,
            text="Alice should review the schema. Decision: Use PostgreSQL with pgvector.",
        ),
    ]


class TestDateExtraction:
    def test_standard_session_id(self):
        assert _extract_date("testproject-2025-03-15_1430") == "2025-03-15"

    def test_multi_hyphen_project(self):
        assert _extract_date("my-cool-project-2025-01-01_0000") == "2025-01-01"

    def test_no_date_in_id(self):
        assert _extract_date("simpleId") == ""

    def test_only_date(self):
        assert _extract_date("2025-12-31") == "2025-12-31"


class TestPipelineSmoke:
    def test_full_pipeline_with_mock_transcriber(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            session_dir = Path(tmpdir) / "session"
            session_dir.mkdir()

            audio_file = session_dir / "audio.wav"
            audio_file.write_bytes(b"\x00" * 1000)

            request = WorkerRequest(
                audio_path=str(audio_file),
                project="testproject",
                session_id="testproject-2025-03-15_1430",
                session_dir=str(session_dir),
            )

            with patch(
                "call2docs_worker.pipeline.transcribe",
                side_effect=_mock_transcribe,
            ):
                response = run_pipeline(request)

            assert response.success is True
            assert len(response.segments) == 4
            assert len(response.keywords) > 0
            assert response.summary is not None
            assert len(response.summary.bullet_points) > 0

            assert (session_dir / "transcript.md").exists()
            assert (session_dir / "summary.md").exists()
            assert (session_dir / "decisions.md").exists()
            assert (session_dir / "todos.md").exists()

            transcript = (session_dir / "transcript.md").read_text()
            assert "PostgreSQL" in transcript

            summary = (session_dir / "summary.md").read_text()
            assert "testproject" in summary

            index = json.loads((session_dir / "index.json").read_text())
            assert index["status"] == "completed"
            assert len(index["keywords"]) > 0
