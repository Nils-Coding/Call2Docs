import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Database from 'better-sqlite3';
import { mkdirSync, rmSync } from 'fs';
import { resolve } from 'path';

const TEST_DIR = resolve(__dirname, '../../../.test-data');
const TEST_DB = resolve(TEST_DIR, 'test.db');

function createTestDb() {
  mkdirSync(TEST_DIR, { recursive: true });
  const db = new Database(TEST_DB);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      session_id TEXT PRIMARY KEY,
      project TEXT NOT NULL,
      date TEXT NOT NULL,
      guild_id TEXT NOT NULL,
      started_by TEXT NOT NULL,
      started_at TEXT NOT NULL,
      ended_at TEXT,
      participants TEXT,
      tags TEXT,
      status TEXT NOT NULL DEFAULT 'recording',
      session_dir TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS search_index (
      session_id TEXT PRIMARY KEY,
      project TEXT NOT NULL,
      date TEXT NOT NULL,
      content TEXT NOT NULL,
      keywords TEXT NOT NULL,
      summary TEXT NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS search_fts USING fts5(
      session_id, project, content, keywords, summary,
      content=search_index, content_rowid=rowid
    );

    CREATE TRIGGER IF NOT EXISTS search_index_ai AFTER INSERT ON search_index BEGIN
      INSERT INTO search_fts(rowid, session_id, project, content, keywords, summary)
      VALUES (new.rowid, new.session_id, new.project, new.content, new.keywords, new.summary);
    END;

    CREATE TRIGGER IF NOT EXISTS search_index_ad AFTER DELETE ON search_index BEGIN
      INSERT INTO search_fts(search_fts, rowid, session_id, project, content, keywords, summary)
      VALUES('delete', old.rowid, old.session_id, old.project, old.content, old.keywords, old.summary);
    END;
  `);
  return db;
}

describe('Database operations', () => {
  let db: Database.Database;

  beforeAll(() => {
    db = createTestDb();
  });

  afterAll(() => {
    db.close();
    rmSync(TEST_DIR, { recursive: true, force: true });
  });

  it('inserts and retrieves a session', () => {
    db.prepare(`
      INSERT INTO sessions
      (session_id, project, date, guild_id, started_by, started_at, status, session_dir, participants, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'test-2025-03-15_1430', 'test', '2025-03-15', 'guild1',
      'user1', '2025-03-15T14:30:00Z', 'completed', '/tmp/test', '[]', '[]',
    );

    const row = db.prepare('SELECT * FROM sessions WHERE session_id = ?')
      .get('test-2025-03-15_1430') as Record<string, string>;
    expect(row).toBeDefined();
    expect(row['project']).toBe('test');
    expect(row['status']).toBe('completed');
    expect(row['session_dir']).toBe('/tmp/test');
  });

  it('retrieves the last session with session_dir', () => {
    const row = db.prepare(
      `SELECT * FROM sessions WHERE status = 'completed' ORDER BY started_at DESC LIMIT 1`,
    ).get() as Record<string, string> | undefined;

    expect(row).toBeDefined();
    expect(row!['session_id']).toBe('test-2025-03-15_1430');
    expect(row!['session_dir']).toBe('/tmp/test');
  });

  it('handles JSON parse of malformed participants gracefully', () => {
    db.prepare(`
      INSERT OR REPLACE INTO sessions
      (session_id, project, date, guild_id, started_by, started_at, status, session_dir, participants, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'bad-json-session', 'test', '2025-01-01', 'guild1',
      'user1', '2025-01-01T00:00:00Z', 'completed', '/tmp/bad', 'not-json', '[]',
    );

    const row = db.prepare('SELECT participants FROM sessions WHERE session_id = ?')
      .get('bad-json-session') as { participants: string };

    let parsed: unknown[];
    try {
      parsed = JSON.parse(row.participants);
    } catch {
      parsed = [];
    }
    expect(parsed).toEqual([]);
  });

  it('indexes and searches content with FTS5', () => {
    db.prepare(`
      INSERT INTO search_index (session_id, project, date, content, keywords, summary)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      'test-2025-03-15_1430', 'test', '2025-03-15',
      'We discussed the database migration strategy for PostgreSQL',
      'database, migration, postgresql',
      'Database migration discussion',
    );

    const results = db.prepare(`
      SELECT session_id, snippet(search_fts, 2, '**', '**', '...', 20) as snippet
      FROM search_fts WHERE search_fts MATCH ?
    `).all('database') as Array<{ session_id: string; snippet: string }>;

    expect(results.length).toBeGreaterThan(0);
    expect(results[0]!.session_id).toBe('test-2025-03-15_1430');
    expect(results[0]!.snippet).toContain('**');
  });

  it('deletes a session and its search index', () => {
    db.prepare('DELETE FROM search_index WHERE session_id = ?').run('test-2025-03-15_1430');
    db.prepare('DELETE FROM sessions WHERE session_id = ?').run('test-2025-03-15_1430');

    const session = db.prepare('SELECT * FROM sessions WHERE session_id = ?')
      .get('test-2025-03-15_1430');
    expect(session).toBeUndefined();

    const index = db.prepare('SELECT * FROM search_index WHERE session_id = ?')
      .get('test-2025-03-15_1430');
    expect(index).toBeUndefined();
  });
});
