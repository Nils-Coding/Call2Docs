# Contributing to Call2Docs

Thank you for your interest in contributing! This guide covers the development setup and conventions.

## Development Setup

1. **Fork and clone** the repository
2. Follow the [Getting Started](README.md#getting-started) instructions
3. Create a feature branch: `git checkout -b feature/my-feature`

## Project Layout

| Directory | Language | Purpose |
|---|---|---|
| `apps/bot/` | TypeScript | Discord bot, slash commands, audio recording, database |
| `apps/worker/` | Python | Whisper transcription, meeting structuring, artifact writing |
| `packages/shared/` | TypeScript | Shared types and utility functions |

## Code Style

### TypeScript
- Strict mode enabled
- ESLint + Prettier for formatting
- Run: `npx eslint apps/bot/src packages/shared/src`

### Python
- Ruff for linting and formatting
- Pydantic for data validation
- Run: `cd apps/worker && ruff check . && ruff format --check .`

## Testing

```bash
# All tests
make test

# TypeScript only
npx vitest run

# Python only
cd apps/worker && source .venv/bin/activate && pytest -v
```

### Writing Tests

- **TypeScript tests** go in `apps/bot/tests/` or `packages/shared/src/__tests__/` (Vitest)
- **Python tests** go in `apps/worker/tests/` (pytest)
- Name test files `*.test.ts` (TS) or `test_*.py` (Python)
- Mock external dependencies (Discord API, Whisper models) in tests

## Pull Request Process

1. Ensure all tests pass: `make test`
2. Ensure linting passes: `make lint`
3. Update documentation if you changed behavior
4. Write a clear PR description explaining the *why*

## Adding a New Slash Command

1. Create `apps/bot/src/commands/mycommand.ts`
2. Export `data` (SlashCommandBuilder) and `execute` (handler function)
3. Import and add it to the `commands` array in `apps/bot/src/commands/index.ts`
4. Run `npm run -w apps/bot register` to register it with Discord

## Improving the Structuring Pipeline

The meeting extraction currently uses regex-based heuristics (`apps/worker/call2docs_worker/structurer/heuristic.py`). To add LLM support:

1. Implement `extract_with_llm()` in `structurer/llm_interface.py`
2. Have `is_available()` return `True` when the LLM backend is configured
3. The pipeline will automatically prefer LLM extraction when available

## Questions?

Open an issue for bugs, feature requests, or questions.
