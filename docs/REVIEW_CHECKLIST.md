# Review Checklist

## Code Quality

- [x] TypeScript strict mode enabled
- [x] ESLint — 0 errors, 0 warnings
- [x] TypeScript compilation — 0 errors (shared + bot)
- [x] Ruff check — 0 errors (Python)
- [x] Ruff format — all files formatted
- [x] No `any` types without justification
- [x] No `require()` calls — all imports use ESM
- [x] Structured logging with levels (Winston)
- [x] Configuration via `.env` with clear error messages for missing values
- [x] Cross-platform path handling (`path.join` instead of string concatenation)

## Functionality

### Slash Commands
- [x] `/start project:<name>` — creates session, joins voice, starts recording, posts visible status
- [x] `/stop` — stops recording, invokes worker, posts structured results
- [x] `/tag <text>` — adds timestamped marker to active session
- [x] `/summary [project] [session]` — retrieves last session minutes with safe file reading
- [x] `/search query:<text> [project] [from] [to]` — FTS5 full-text search
- [x] `/privacy` — explains consent and data handling
- [x] `/delete session:<id>` — deletes artifacts with permission check (owner or admin)

### Audio Recording
- [x] Joins voice channel, subscribes to per-user Opus streams
- [x] Decodes Opus → PCM via prism-media with proper error handling
- [x] Graceful handling when prism-media is missing (logs error, skips recording)
- [x] Writes valid WAV file with correct header
- [x] Bot self-mutes (listener only)

### Worker Pipeline
- [x] CLI entry point (JSON stdin → JSON stdout)
- [x] faster-whisper transcription (with openai-whisper fallback, with no-backend fallback)
- [x] Heuristic extraction: decisions, todos (with correct owner/text assignment), summary, keywords
- [x] Bilingual pattern support (English + German)
- [x] Artifact writer preserves existing `index.json` fields when merging
- [x] Robust date parsing from session IDs

### Storage & Search
- [x] Directory structure: `data/projects/<project>/sessions/<YYYY-MM-DD_HHMM>/`
- [x] SQLite with WAL mode
- [x] FTS5 virtual table with triggers for automatic index sync
- [x] Safe JSON parsing for database fields (no crashes on malformed data)

## Tests

- [x] **TypeScript: 11 tests passing**
  - Shared: 6 tests (path building, date formatting, cross-platform)
  - Bot: 5 tests (SQLite CRUD, FTS5 search, JSON safety, deletion)
- [x] **Python: 22 tests passing**
  - Heuristic extraction: 9 tests (decisions, todos, owners, keywords, German)
  - Pipeline: 5 tests (date extraction, full smoke test with mock)
  - Schemas: 5 tests (validation, roundtrip, error responses)
  - Writer: 3 tests (file creation, index merge, empty artifacts)
- [x] **Total: 33 tests, all green**

## Security & Privacy

- [x] No recording without explicit `/start`
- [x] Visible status embed when recording is active
- [x] Delete command with permission checks
- [x] No secrets in repository (verified by grep)
- [x] `.env.example` with empty values and documentation
- [x] `SECURITY.md` with threat model and risk matrix
- [x] `PRIVACY.md` with consent workflow and GDPR guidance

## Documentation

- [x] `README.md` — Step-by-step setup, bot creation walkthrough, configuration reference, troubleshooting
- [x] `ARCHITECTURE.md` — System diagram, data flow, component descriptions, design decisions
- [x] `PRIVACY.md` — Consent, data handling, deletion, GDPR
- [x] `docs/SECURITY.md` — Threat model, risk matrix, hardening recommendations
- [x] `CONTRIBUTING.md` — Dev setup, code style, PR process, extension guide
- [x] `LICENSE` — MIT
- [x] `.editorconfig` — Consistent formatting across editors

## CI/CD

- [x] GitHub Actions workflow with separate TS and Python jobs
- [x] Lint + build + test in CI
- [x] No flaky tests or external dependencies in CI

## Developer Experience

- [x] `Makefile` with `help` target documenting all commands
- [x] `npm workspaces` for monorepo management
- [x] Clear error messages for misconfiguration
- [x] `.env.example` with documented options and defaults

## Known Limitations

1. **No speaker diarization** — All audio mixed into one stream
2. **Heuristic extraction** — Regex-based; LLM interface ready but not implemented
3. **Sequential processing** — One transcription at a time per guild
4. **No audio encryption at rest** — Files stored unencrypted on disk
5. **prism-media required** — Without it, audio recording produces no valid output
