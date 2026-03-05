"""Tests for Pydantic schema validation."""

from call2docs_worker.schemas import WorkerRequest, WorkerResponse


class TestWorkerRequest:
    def test_valid_request(self):
        req = WorkerRequest(
            audio_path="/tmp/audio.wav",
            project="myproject",
            session_id="myproject-2025-01-01_1200",
            session_dir="/tmp/sessions/myproject/2025-01-01_1200",
        )
        assert req.whisper_model == "base"
        assert req.markers == []

    def test_request_with_markers(self):
        data = {
            "audio_path": "/tmp/audio.wav",
            "project": "proj",
            "session_id": "s1",
            "session_dir": "/tmp/s1",
            "markers": [
                {
                    "text": "Important decision",
                    "timestamp": "2025-01-01T12:00:00Z",
                    "offset_ms": 5000,
                    "added_by": "user1",
                }
            ],
        }
        req = WorkerRequest.model_validate(data)
        assert len(req.markers) == 1
        assert req.markers[0].text == "Important decision"

    def test_request_json_roundtrip(self):
        req = WorkerRequest(
            audio_path="/tmp/a.wav",
            project="p",
            session_id="s",
            session_dir="/tmp/s",
        )
        json_str = req.model_dump_json()
        parsed = WorkerRequest.model_validate_json(json_str)
        assert parsed.audio_path == req.audio_path


class TestWorkerResponse:
    def test_success_response(self):
        resp = WorkerResponse(
            success=True,
            keywords=["k1", "k2"],
            segments=[],
        )
        assert resp.success is True
        assert resp.error is None

    def test_error_response(self):
        resp = WorkerResponse(success=False, error="Something broke")
        assert resp.success is False
        assert resp.error == "Something broke"
