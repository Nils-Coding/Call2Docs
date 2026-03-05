"""Tests for the artifact writer module."""

import json
import tempfile
from pathlib import Path

from call2docs_worker.schemas import DecisionItem, MinutesSummary, TodoItem, TranscriptSegment
from call2docs_worker.writer import write_artifacts


class TestWriteArtifacts:
    def test_writes_all_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            segments = [
                TranscriptSegment(start=0.0, end=5.0, text="Hello world"),
                TranscriptSegment(start=5.0, end=10.0, text="This is a test"),
            ]
            summary = MinutesSummary(
                session_id="s1",
                project="test",
                date="2025-01-01",
                bullet_points=["Point one", "Point two"],
                keywords=["hello", "test"],
            )
            todos = [TodoItem(id=1, text="Do something", owner="Alice", done=False)]
            decisions = [DecisionItem(id=1, text="Use Python", context="For the backend")]

            paths = write_artifacts(tmpdir, segments, summary, todos, decisions)

            assert "transcript" in paths
            assert "summary" in paths
            assert "decisions" in paths
            assert "todos" in paths

            transcript = Path(paths["transcript"]).read_text()
            assert "Hello world" in transcript
            assert "00:00" in transcript

            summary_text = Path(paths["summary"]).read_text()
            assert "Point one" in summary_text
            assert "hello" in summary_text

            decisions_text = Path(paths["decisions"]).read_text()
            assert "Use Python" in decisions_text

            todos_text = Path(paths["todos"]).read_text()
            assert "Do something" in todos_text
            assert "@Alice" in todos_text

    def test_preserves_existing_index_json_fields(self):
        """Ensure worker results merge into index.json without overwriting session metadata."""
        with tempfile.TemporaryDirectory() as tmpdir:
            index_path = Path(tmpdir) / "index.json"
            index_path.write_text(
                json.dumps(
                    {
                        "sessionId": "s1",
                        "project": "test",
                        "startedBy": "user123",
                        "participants": ["user123", "user456"],
                    }
                )
            )

            segments = [TranscriptSegment(start=0.0, end=5.0, text="Test")]
            summary = MinutesSummary(
                session_id="s1",
                project="test",
                date="2025-01-01",
                bullet_points=["Bullet"],
                keywords=["kw"],
            )

            write_artifacts(tmpdir, segments, summary, [], [])

            index = json.loads(index_path.read_text())
            assert index["status"] == "completed"
            assert index["sessionId"] == "s1"
            assert index["startedBy"] == "user123"
            assert index["participants"] == ["user123", "user456"]
            assert "kw" in index["keywords"]

    def test_handles_empty_artifacts(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            summary = MinutesSummary(
                session_id="s1",
                project="test",
                date="2025-01-01",
                bullet_points=[],
                keywords=[],
            )

            paths = write_artifacts(tmpdir, [], summary, [], [])

            assert Path(paths["transcript"]).exists()
            assert Path(paths["decisions"]).exists()
            assert "No decisions" in Path(paths["decisions"]).read_text()
            assert "No action items" in Path(paths["todos"]).read_text()
