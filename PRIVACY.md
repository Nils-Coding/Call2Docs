# Privacy & Consent — Call2Docs

## Consent Workflow

### Before Recording
1. A user must explicitly run `/start project:<name>` to begin recording
2. The bot posts a **visible embed** in the text channel stating recording is active
3. All voice channel participants can see the bot has joined and the status message
4. There is **no automatic, silent, or scheduled recording**

### During Recording
- The status message remains visible throughout the session
- Users can leave the voice channel at any time to stop being recorded
- Tags added via `/tag` are attributed to the user who added them
- Participant IDs are tracked for transparency

### After Recording
- The `/stop` command ends recording immediately
- All artifacts are generated and stored locally
- Results are posted to the text channel for review

## Data Collection

### What is stored:
| Data | Purpose | Location |
|---|---|---|
| Audio recording (WAV) | Source material for transcription | `data/projects/.../audio.wav` |
| Transcript text | Timestamped text of the conversation | `data/projects/.../transcript.md` |
| Meeting minutes | Summary, decisions, todos | `data/projects/.../summary.md` etc. |
| Session metadata | Who started, participants, timestamps | `data/projects/.../index.json` |
| Search index | Full-text search capability | `data/call2docs.db` |

### What is NOT collected:
- No data is sent to external services (all processing is local)
- No persistent user profiles or tracking
- No message content outside of slash commands
- No presence or activity data

## Data Storage

- All data is stored **locally on the server** running the bot
- No cloud storage, no external APIs (unless LLM is explicitly configured)
- The SQLite database contains indexed text only, not audio
- Audio files are the largest storage item and can be deleted independently

## Data Deletion

### Per-Session Deletion
- Use `/delete session:<session-id>` to delete all artifacts of a session
- This removes: audio file, transcript, minutes, metadata, and search index entry
- Deletion is **permanent and irreversible**

### Access Control for Deletion
- The user who started the session can delete it
- Server administrators can delete any session
- No other users can delete sessions

### Bulk Deletion
- To delete all data: remove the `data/` directory
- To delete a project's data: remove `data/projects/<project>/`

## Guardrails in Code

The following hard guardrails are implemented:

1. **No recording without explicit `/start`** — The audio recorder is only instantiated after a user command
2. **Visible status** — An embed is always posted when recording starts
3. **No background recording** — If the bot disconnects or restarts, no recording continues
4. **Session isolation** — Only one session per guild at a time
5. **Permission checks** — Deletion requires ownership or admin rights

## GDPR Considerations

If operating in the EU:
- Ensure all voice channel participants are informed (the visible embed serves as notice)
- Provide deletion mechanism (implemented via `/delete`)
- Keep data local (no cross-border transfer by default)
- Consider adding a consent confirmation step before recording starts
- Document the data processing in your server's privacy policy

## Recommendations for Server Operators

1. Add a notice to your server rules about Call2Docs recording capability
2. Create a dedicated voice channel for recorded meetings
3. Inform participants before they join that recording is possible
4. Regularly clean up old sessions with `/delete`
5. Set up appropriate Discord channel permissions for the bot commands
