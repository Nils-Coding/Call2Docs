# Architecture

## System Overview

```
┌─────────────────┐     ┌──────────────────────┐     ┌─────────────────────┐
│ Discord Voice   │     │  Discord Bot          │     │  Python Worker      │
│ Channel         │────▶│  (Node.js / TS)       │────▶│  (faster-whisper)   │
│                 │     │                       │     │                     │
│ Opus streams    │     │  • Slash commands      │     │  • Transcription    │
│ from users      │     │  • Session lifecycle   │     │  • Structuring      │
│                 │     │  • Audio → WAV         │     │  • Artifact writing │
└─────────────────┘     │  • SQLite FTS5 index   │     └─────────────────────┘
                        └───────────┬───────────┘
                                    │
                        ┌───────────▼───────────┐
                        │  Local File System    │
                        │  + SQLite Database    │
                        │                       │
                        │  data/projects/...    │
                        │  data/call2docs.db    │
                        └───────────────────────┘
```

## Components

### Discord Bot (`apps/bot/`)

**Stack:** Node.js, TypeScript, discord.js v14, better-sqlite3

The bot manages the full lifecycle: slash command handling, voice channel connection, audio recording, worker invocation, result indexing, and query responses.

**Key modules:**

| Module | Responsibility |
|---|---|
| `commands/` | One file per slash command — self-contained handlers |
| `services/session-manager.ts` | Session state machine: idle → recording → processing → completed/failed |
| `services/audio-recorder.ts` | Subscribes to per-user Opus streams, decodes to PCM, writes WAV |
| `services/worker-bridge.ts` | Spawns the Python worker as a child process |
| `services/database.ts` | SQLite schema, FTS5 indexing, session CRUD |
| `config.ts` | `.env`-based configuration with validation |
| `logger.ts` | Structured logging via Winston |

### Python Worker (`apps/worker/`)

**Stack:** Python 3.10+, faster-whisper, Pydantic

The worker is a stateless CLI tool. It receives a JSON request on stdin, processes the audio, and returns a JSON response on stdout. Logs go to stderr.

**Key modules:**

| Module | Responsibility |
|---|---|
| `transcriber/whisper_transcriber.py` | Whisper transcription with faster-whisper (preferred) and openai-whisper (fallback) |
| `structurer/heuristic.py` | Regex-based extraction of decisions, todos, keywords, summary |
| `structurer/llm_interface.py` | Interface for future LLM-based extraction |
| `writer.py` | Writes markdown artifacts and updates `index.json` |
| `pipeline.py` | Orchestrates: transcribe → structure → write |
| `cli.py` | Entry point — JSON stdin/stdout protocol |

### Shared Package (`packages/shared/`)

TypeScript interfaces and utility functions shared by the bot. The Python worker has equivalent Pydantic models in `schemas.py`.

## Data Flow

### Recording Session

```
1. /start project:myproject
   ├── Bot joins voice channel (self-muted)
   ├── Session created (status: recording)
   ├── Status embed posted: "🔴 Transkription aktiv"
   └── Audio recorder subscribes to Opus streams

2. During recording
   ├── Per-user Opus → PCM decode via prism-media
   ├── All PCM data written to audio.wav (mixed)
   └── /tag commands append timestamped markers

3. /stop
   ├── Recording stopped, WAV header finalized
   ├── Session status → processing
   ├── Bot leaves voice channel
   └── "⏳ Verarbeitung läuft..." embed posted

4. Worker invocation (child_process.execFile)
   ├── stdin:  JSON WorkerRequest (audio_path, project, session_id, markers)
   ├── Worker: faster-whisper transcription
   ├── Worker: heuristic extraction (summary, decisions, todos, keywords)
   ├── Worker: writes transcript.md, summary.md, decisions.md, todos.md
   └── stdout: JSON WorkerResponse (paths, segments, structured data)

5. Post-processing
   ├── Session status → completed
   ├── Session indexed in SQLite FTS5
   └── "✅ Meeting Minutes fertig" embed with results
```

## Communication Protocol

### Bot → Worker (child process)

**Why CLI over HTTP:**
- No separate service to deploy or manage
- Natural process isolation and cleanup
- No port management or service discovery
- Sufficient for MVP (one transcription at a time per guild)

**Protocol:**
- **Input:** JSON `WorkerRequest` on stdin
- **Output:** JSON `WorkerResponse` on stdout
- **Logs:** stderr (captured by bot for debug logging)
- **Timeout:** 10 minutes maximum

**Future:** For concurrent processing, the worker can be upgraded to a FastAPI service with a task queue. The `WorkerRequest`/`WorkerResponse` schemas are designed to be transport-agnostic.

## Storage

### File System

```
data/projects/<project>/sessions/<YYYY-MM-DD_HHMM>/
├── audio.wav        # PCM audio recording
├── transcript.md    # Timestamped transcript
├── summary.md       # Bullet-point summary + keywords
├── decisions.md     # Numbered decisions with context
├── todos.md         # Action items with optional owners
└── index.json       # Session metadata + worker results
```

### SQLite Database (`data/call2docs.db`)

| Table | Purpose |
|---|---|
| `sessions` | Session metadata, status, file paths |
| `search_index` | Full-text content for search |
| `search_fts` (FTS5) | Virtual table for fast keyword search |

WAL mode is enabled for concurrent read safety.

## Structuring Strategy

### Current: Heuristic Extraction

The heuristic module uses regex patterns and frequency analysis:

- **Decisions:** Matches phrases like "we decided to...", "let's go with...", "Entscheidung:..."
- **Todos:** Matches "TODO:", "action item:", "[person] should...", "Bitte [person],..."
- **Summary:** Extractive — selects information-dense sentences (scored by word count, numbers, names)
- **Keywords:** Frequency-based extraction with bilingual (EN/DE) stopword filtering

### Future: LLM Extraction

The `llm_interface.py` module defines a clear interface:
1. Implement `extract_with_llm()` with your preferred LLM
2. Set `LLM_PROVIDER` in the environment
3. The pipeline will prefer LLM extraction when available, with heuristic fallback
