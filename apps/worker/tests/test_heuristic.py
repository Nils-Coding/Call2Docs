"""Tests for the heuristic structuring module."""

from call2docs_worker.schemas import TranscriptSegment
from call2docs_worker.structurer.heuristic import extract_structure


def _make_segments(texts: list[str]) -> list[TranscriptSegment]:
    return [
        TranscriptSegment(start=i * 10.0, end=(i + 1) * 10.0, text=t) for i, t in enumerate(texts)
    ]


class TestExtractStructure:
    def test_empty_input(self):
        summary, todos, decisions = extract_structure([], "proj", "s1", "2025-01-01")
        assert summary.session_id == "s1"
        assert summary.project == "proj"
        assert len(summary.bullet_points) >= 1

    def test_extracts_decisions(self):
        segments = _make_segments(
            [
                "We discussed the architecture options at length.",
                "We decided to use PostgreSQL for the main database.",
                "Let's go with React for the frontend framework.",
                "The timeline looks good overall for the project.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(decisions) >= 1
        decision_texts = [d.text.lower() for d in decisions]
        assert any("postgresql" in t for t in decision_texts)

    def test_extracts_todos_labeled(self):
        segments = _make_segments(
            [
                "TODO: Set up CI pipeline for the new repository.",
                "Action item: Write integration tests for the API.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(todos) >= 1
        todo_texts = [t.text.lower() for t in todos]
        assert any("ci" in t or "pipeline" in t for t in todo_texts)

    def test_extracts_todos_with_owner(self):
        segments = _make_segments(
            [
                "Alice should review the database schema changes carefully.",
                "Please Bob, update the deployment documentation soon.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(todos) >= 1
        owners = [t.owner for t in todos if t.owner]
        assert len(owners) >= 1

    def test_todo_text_is_not_owner(self):
        """Ensure the text field contains the action, not the person's name."""
        segments = _make_segments(["Alice should review the database schema changes carefully."])
        _, todos, _ = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(todos) >= 1
        assert "review" in todos[0].text.lower()
        assert todos[0].owner == "Alice"

    def test_extracts_keywords(self):
        segments = _make_segments(
            [
                "The kubernetes cluster needs optimization for production workloads.",
                "Database performance monitoring should be improved significantly.",
                "We need better kubernetes pod resource limits configured.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert "kubernetes" in summary.keywords

    def test_builds_summary_bullets(self):
        segments = _make_segments(
            [
                "The quarterly review showed 15% increase in revenue.",
                "Customer satisfaction scores improved to 4.5 out of 5.",
                "The engineering team delivered all planned features on time.",
                "Marketing campaign reached 50000 new users this month.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert 1 <= len(summary.bullet_points) <= 7


class TestGermanPatterns:
    def test_german_decisions(self):
        segments = _make_segments(
            [
                "Wir besprechen die verschiedenen Optionen für das Backend.",
                "Entscheidung: Wir nehmen FastAPI als Backend Framework.",
                "Wir machen das Deployment über Docker Compose.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(decisions) >= 1

    def test_german_todos(self):
        segments = _make_segments(
            [
                "Aufgabe: Die API Dokumentation muss aktualisiert werden.",
                "Bitte Max, erstelle das neue Repository für das Projekt.",
            ]
        )
        summary, todos, decisions = extract_structure(segments, "proj", "s1", "2025-01-01")
        assert len(todos) >= 1
