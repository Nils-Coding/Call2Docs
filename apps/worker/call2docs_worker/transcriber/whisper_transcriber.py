"""Transcription module using faster-whisper (with fallback to openai-whisper)."""

from __future__ import annotations

import logging
from pathlib import Path

from call2docs_worker.schemas import TranscriptSegment

logger = logging.getLogger(__name__)


def transcribe(
    audio_path: str,
    model_name: str = "base",
    device: str = "cpu",
    compute_type: str = "int8",
) -> list[TranscriptSegment]:
    """Transcribe audio file and return timed segments.

    Attempts faster-whisper first, falls back to openai-whisper,
    and finally returns an empty transcript with a warning.
    """
    audio = Path(audio_path)
    if not audio.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    if audio.stat().st_size < 100:
        logger.warning("Audio file is very small (%d bytes), likely empty", audio.stat().st_size)
        return []

    try:
        return _transcribe_faster_whisper(audio_path, model_name, device, compute_type)
    except ImportError:
        logger.warning("faster-whisper not available, trying openai-whisper fallback")
    except Exception as e:
        logger.error("faster-whisper failed: %s, trying fallback", e)

    try:
        return _transcribe_openai_whisper(audio_path, model_name)
    except ImportError:
        logger.warning("openai-whisper also not available")
    except Exception as e:
        logger.error("openai-whisper fallback also failed: %s", e)

    logger.error("No transcription backend available. Returning empty transcript.")
    return []


def _transcribe_faster_whisper(
    audio_path: str,
    model_name: str,
    device: str,
    compute_type: str,
) -> list[TranscriptSegment]:
    from faster_whisper import WhisperModel

    logger.info("Loading faster-whisper model '%s' on %s (%s)", model_name, device, compute_type)
    model = WhisperModel(model_name, device=device, compute_type=compute_type)
    segments_iter, info = model.transcribe(audio_path, beam_size=5)

    logger.info("Detected language: %s (prob %.2f)", info.language, info.language_probability)

    segments: list[TranscriptSegment] = []
    for seg in segments_iter:
        segments.append(
            TranscriptSegment(
                start=round(seg.start, 2),
                end=round(seg.end, 2),
                text=seg.text.strip(),
            )
        )

    logger.info("Transcription complete: %d segments", len(segments))
    return segments


def _transcribe_openai_whisper(
    audio_path: str,
    model_name: str,
) -> list[TranscriptSegment]:
    import whisper

    logger.info("Loading openai-whisper model '%s'", model_name)
    model = whisper.load_model(model_name)
    result = model.transcribe(audio_path)

    segments: list[TranscriptSegment] = []
    for seg in result.get("segments", []):
        segments.append(
            TranscriptSegment(
                start=round(seg["start"], 2),
                end=round(seg["end"], 2),
                text=seg["text"].strip(),
            )
        )

    logger.info("Transcription complete: %d segments", len(segments))
    return segments
