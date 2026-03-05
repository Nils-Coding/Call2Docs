# Security — Call2Docs

## Threat Model

### Assets
1. **Discord Bot Token** — Full access to the bot's Discord account
2. **Audio Recordings** — Potentially sensitive conversation content
3. **Transcripts & Minutes** — Structured sensitive business information
4. **SQLite Database** — Search index containing conversation content

### Threat Categories

#### T1: Token Exposure
**Risk:** Bot token leaked via code, logs, or environment
**Mitigations:**
- Token loaded from `.env` file (gitignored)
- `.env.example` contains placeholder values only
- No token logging (Winston logger configured to avoid secret fields)
- CI uses GitHub Secrets, not hardcoded values

#### T2: Unauthorized Recording
**Risk:** Bot records without consent or awareness
**Mitigations:**
- Recording requires explicit `/start` command
- Visible status embed posted in text channel
- No automatic/scheduled recording capability
- Bot self-mutes to signal it's a listener, not a participant

#### T3: Data Access by Unauthorized Users
**Risk:** Sensitive meeting data accessed by non-participants
**Mitigations:**
- Slash commands respect Discord's channel permissions
- `/delete` restricted to session owner or admin
- Data stored server-side, not accessible via Discord API
- No file URLs exposed (content embedded in Discord messages)

#### T4: File System Access
**Risk:** Attacker gains access to the server's file system
**Mitigations:**
- Data directory permissions should be restricted (documented in setup)
- SQLite WAL mode for crash safety
- No sensitive data in filenames or directory names

#### T5: Worker Process Injection
**Risk:** Malicious input to the Python worker
**Mitigations:**
- Worker input validated via Pydantic schemas
- Worker invoked with fixed arguments (no shell interpolation)
- `execFile` used instead of `exec` (prevents shell injection)
- Worker runs with the same OS user as the bot (no privilege escalation)

#### T6: Denial of Service
**Risk:** Resource exhaustion via large recordings or many sessions
**Mitigations:**
- Worker has a 10-minute timeout
- One session per guild at a time
- Audio buffer size limited by available memory
- SQLite handles concurrent reads gracefully

#### T7: Dependency Vulnerabilities
**Risk:** Vulnerable npm/pip packages
**Mitigations:**
- Regular `npm audit` / `pip audit` recommended
- CI pipeline catches breaking changes
- Minimal dependency surface (fewer packages = fewer attack vectors)

### Risk Matrix

| Threat | Likelihood | Impact | Priority |
|---|---|---|---|
| T1: Token Exposure | Medium | Critical | High |
| T2: Unauthorized Recording | Low | High | Medium |
| T3: Unauthorized Data Access | Low | High | Medium |
| T4: File System Access | Low | Critical | Medium |
| T5: Worker Injection | Low | Medium | Low |
| T6: DoS | Medium | Low | Low |
| T7: Dependency Vulns | Medium | Medium | Medium |

### Recommended Hardening (Beyond MVP)

1. **Encryption at rest** — Encrypt audio files and database with a server-side key
2. **Audit logging** — Log all access to session data with user IDs
3. **Rate limiting** — Limit command frequency per user/guild
4. **Auto-expiry** — Automatically delete sessions older than N days
5. **Network isolation** — Run bot and worker in separate containers with restricted network
6. **Consent confirmation** — Require explicit opt-in from all voice channel participants before recording starts
