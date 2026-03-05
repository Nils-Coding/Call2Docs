# Call2Docs

> Automatically document your Discord voice calls — from audio to structured meeting minutes.

Call2Docs is a self-hosted Discord bot that records voice channel conversations, transcribes them locally with [Whisper](https://github.com/openai/whisper), and produces structured meeting minutes — complete with summaries, decisions, action items, and full-text search.

**Everything runs locally. No data leaves your server.**

---

## Features

- **Voice Recording** — Joins your Discord voice channel and records all participants
- **Local Transcription** — Uses [faster-whisper](https://github.com/SYSTRAN/faster-whisper) for fast, offline speech-to-text
- **Structured Minutes** — Automatically extracts summaries, decisions, and action items
- **Full-Text Search** — SQLite FTS5 index lets you search across all past sessions
- **Privacy-First** — No cloud APIs, visible recording status, built-in data deletion
- **Slash Commands** — Clean Discord UI with embeds and rich formatting

## Commands

| Command | Description |
|---|---|
| `/start project:<name>` | Start recording in your current voice channel |
| `/stop` | Stop recording and generate meeting minutes |
| `/tag <text>` | Add a timestamped marker during recording |
| `/summary [project] [session]` | View meeting minutes from the last session |
| `/search query:<text> [project] [from] [to]` | Full-text search across past sessions |
| `/privacy` | View data handling and privacy information |
| `/delete session:<id>` | Permanently delete a session and all its artifacts |

---

## Getting Started

### Prerequisites

| Tool | Version | Purpose |
|---|---|---|
| [Node.js](https://nodejs.org) | >= 18 | Discord bot runtime |
| [Python](https://python.org) | >= 3.10 | Whisper transcription worker |
| [ffmpeg](https://ffmpeg.org) | any | Audio processing (required by faster-whisper) |

### 1. Create a Discord Bot

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **New Application** → give it a name → **Create**
3. Go to the **Bot** tab:
   - Click **Reset Token** → copy the token (you'll need it in step 3)
   - Enable **Message Content Intent** is **not** needed
   - Under Privileged Gateway Intents, ensure **Server Members Intent** and **Presence Intent** are **off** (not needed)
4. Go to **OAuth2 → URL Generator**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions: `Connect`, `Speak`, `Send Messages`, `Embed Links`, `Use Slash Commands`
   - Copy the generated URL and open it to invite the bot to your server
5. Note your **Application ID** (on the General Information page) — this is your Client ID

### 2. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/Call2Docs.git
cd Call2Docs

# Install Node.js dependencies
npm install

# Set up Python worker
cd apps/worker
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
cd ../..
```

### 3. Configure

```bash
cp .env.example .env
```

Edit `.env` and fill in your Discord credentials:

```env
DISCORD_TOKEN=your-bot-token-from-step-1
DISCORD_CLIENT_ID=your-application-id-from-step-1
```

See [Configuration Reference](#configuration-reference) for all options.

### 4. Register Slash Commands

```bash
# For development (instant, guild-specific):
npm run -w apps/bot register

# For production (global, takes up to 1 hour to propagate):
# Remove DISCORD_GUILD_ID from .env, then run the same command
```

### 5. Run

```bash
# Development (with auto-reload)
npm run bot:dev

# Production
npm run build
npm run bot:start
```

### 6. Test It

1. Join a voice channel in your Discord server
2. Type `/start project:test`
3. Talk for 30+ seconds
4. Type `/stop`
5. Wait for the transcription to complete — the bot will post the meeting minutes

---

## Configuration Reference

All configuration is via environment variables (`.env` file in the project root).

| Variable | Required | Default | Description |
|---|---|---|---|
| `DISCORD_TOKEN` | **Yes** | — | Bot token from the Discord Developer Portal |
| `DISCORD_CLIENT_ID` | **Yes** | — | Application/Client ID from the Discord Developer Portal |
| `DISCORD_GUILD_ID` | No | — | Guild ID for dev (enables instant slash command registration) |
| `DATA_DIR` | No | `./data` | Path where recordings, transcripts, and the database are stored |
| `WORKER_PATH` | No | `./apps/worker` | Path to the Python worker directory |
| `WHISPER_MODEL` | No | `base` | Whisper model: `tiny`, `base`, `small`, `medium`, `large-v3` |
| `WHISPER_DEVICE` | No | `cpu` | `cpu` or `cuda` (GPU acceleration) |
| `WHISPER_COMPUTE_TYPE` | No | `int8` | Quantization: `int8`, `float16`, `float32` |
| `PYTHON_BIN` | No | `python3` | Path to the Python binary (if not on PATH) |
| `LOG_LEVEL` | No | `info` | Logging verbosity: `debug`, `info`, `warn`, `error` |

### Whisper Model Guide

| Model | Size | Speed | Quality | VRAM |
|---|---|---|---|---|
| `tiny` | 39 MB | Fastest | Basic | ~1 GB |
| `base` | 74 MB | Fast | Good | ~1 GB |
| `small` | 244 MB | Medium | Better | ~2 GB |
| `medium` | 769 MB | Slow | Great | ~5 GB |
| `large-v3` | 1550 MB | Slowest | Best | ~10 GB |

For CPU usage, `base` is recommended. For GPU, `small` or `medium` offer a good quality/speed trade-off.

---

## Project Structure

```
Call2Docs/
├── apps/
│   ├── bot/                 # Discord bot (Node.js + TypeScript)
│   │   ├── src/
│   │   │   ├── commands/    # Slash command handlers
│   │   │   ├── services/    # Session manager, audio recorder, database, worker bridge
│   │   │   ├── config.ts    # Environment-based configuration
│   │   │   ├── logger.ts    # Structured logging (Winston)
│   │   │   └── index.ts     # Bot entry point
│   │   └── tests/
│   └── worker/              # Transcription worker (Python)
│       ├── call2docs_worker/
│       │   ├── transcriber/ # Whisper integration (faster-whisper + fallback)
│       │   ├── structurer/  # Meeting extraction (heuristic + LLM interface)
│       │   ├── pipeline.py  # Orchestrator
│       │   ├── writer.py    # Artifact file writer
│       │   └── cli.py       # CLI entry point (JSON stdin/stdout)
│       └── tests/
├── packages/
│   └── shared/              # Shared TypeScript types and utilities
├── data/                    # Runtime data (gitignored)
│   ├── projects/
│   │   └── <project>/sessions/<YYYY-MM-DD_HHMM>/
│   │       ├── audio.wav
│   │       ├── transcript.md
│   │       ├── summary.md
│   │       ├── decisions.md
│   │       ├── todos.md
│   │       └── index.json
│   └── call2docs.db         # SQLite search index
├── docs/                    # Additional documentation
├── .github/workflows/       # CI pipeline
└── .env.example             # Configuration template
```

---

## Discord Bot Permissions

Call2Docs follows the **principle of least privilege**.

### Required Permissions

| Permission | Why |
|---|---|
| Connect | Join voice channels to record |
| Speak | Required by Discord for voice connections (bot is self-muted) |
| Send Messages | Post recording status and results |
| Embed Links | Rich formatting for meeting minutes |
| Use Slash Commands | Handle `/start`, `/stop`, etc. |

### Required Gateway Intents

| Intent | Why |
|---|---|
| Guilds | Access server information and channels |
| GuildVoiceStates | Detect voice channel membership, receive audio streams |

**Not required:** Message Content, Server Members, Presence — Call2Docs uses slash commands only.

---

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full system design, data flow diagrams, and design decisions.

## Privacy & Data Handling

See [PRIVACY.md](PRIVACY.md) for the consent workflow, data storage details, and deletion mechanisms.

## Security

See [docs/SECURITY.md](docs/SECURITY.md) for the threat model and hardening recommendations.

---

## Development

```bash
# Run all tests
make test

# Lint everything
make lint

# Build TypeScript
make build

# Or individually:
npx vitest run                                              # TS tests
cd apps/worker && source .venv/bin/activate && pytest -v    # Python tests
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidelines.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| `Missing required env var: DISCORD_TOKEN` | Create `.env` from `.env.example` and add your bot token |
| Bot can't join voice channel | Ensure the bot has **Connect** and **Speak** permissions in the channel |
| No audio data after recording | Install `ffmpeg` and `sodium-native`. Check that users aren't server-muted |
| Transcription fails or is empty | Verify the Python venv is activated and `faster-whisper` is installed |
| Commands not showing in Discord | Run `npm run -w apps/bot register`. Guild commands appear instantly; global ones take up to 1 hour |
| Worker timeout on large files | Use a smaller Whisper model (`tiny` or `base`) or split long meetings |
| `prism-media is not installed` | Run `npm install prism-media` in the project root |
| Search returns no results | Sessions must complete processing before they're searchable |

---

## License

[MIT](LICENSE)
