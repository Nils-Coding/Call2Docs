import Database from 'better-sqlite3';
import { resolve } from 'path';
import { mkdirSync } from 'fs';
import type { IndexEntry, SearchResult, SessionMeta } from '@call2docs/shared';
import { DATA_PATHS } from '@call2docs/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';

let db: Database.Database | null = null;

function safeJsonParse<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToMeta(row: Record<string, string>): SessionMeta {
  return {
    sessionId: row['session_id'],
    project: row['project'],
    guildId: row['guild_id'],
    channelId: '',
    startedBy: row['started_by'],
    startedAt: row['started_at'],
    endedAt: row['ended_at'] ?? undefined,
    participants: safeJsonParse(row['participants'], []),
    tags: safeJsonParse(row['tags'], []),
    status: row['status'] as SessionMeta['status'],
  };
}

export function getDb(): Database.Database {
  if (db) return db;

  mkdirSync(config.dataDir, { recursive: true });
  const dbPath = resolve(config.dataDir, DATA_PATHS.dbFile);
  db = new Database(dbPath);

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
      session_id,
      project,
      content,
      keywords,
      summary,
      content=search_index,
      content_rowid=rowid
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

  logger.info('Database initialized', { path: dbPath });
  return db;
}

export function upsertSession(meta: SessionMeta, sessionDir: string): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO sessions
    (session_id, project, date, guild_id, started_by, started_at, ended_at, participants, tags, status, session_dir)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    meta.sessionId,
    meta.project,
    meta.startedAt.split('T')[0],
    meta.guildId,
    meta.startedBy,
    meta.startedAt,
    meta.endedAt ?? null,
    JSON.stringify(meta.participants),
    JSON.stringify(meta.tags),
    meta.status,
    sessionDir,
  );
}

export function indexSession(entry: IndexEntry): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO search_index
    (session_id, project, date, content, keywords, summary)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(entry.sessionId, entry.project, entry.date, entry.content, entry.keywords, entry.summary);
}

export function searchSessions(
  query: string,
  project?: string,
  from?: string,
  to?: string,
  limit = 10,
): SearchResult[] {
  const db = getDb();
  let sql = `
    SELECT session_id, project, date, snippet(search_fts, 2, '**', '**', '...', 40) as snippet,
           rank
    FROM search_fts
    WHERE search_fts MATCH ?
  `;
  const params: (string | number)[] = [query];

  if (project) {
    sql += ` AND project = ?`;
    params.push(project);
  }

  sql += ` ORDER BY rank LIMIT ?`;
  params.push(limit);

  const rows = db.prepare(sql).all(...params) as Array<{
    session_id: string;
    project: string;
    date: string;
    snippet: string;
    rank: number;
  }>;

  let results = rows.map((r) => ({
    sessionId: r.session_id,
    project: r.project,
    date: r.date,
    snippet: r.snippet,
    score: Math.abs(r.rank),
  }));

  if (from) {
    results = results.filter((r) => r.date >= from);
  }
  if (to) {
    results = results.filter((r) => r.date <= to);
  }

  return results;
}

export function getLastSession(
  project?: string,
): { meta: SessionMeta; sessionDir: string } | null {
  const db = getDb();
  let sql = `SELECT * FROM sessions WHERE status = 'completed'`;
  const params: string[] = [];

  if (project) {
    sql += ` AND project = ?`;
    params.push(project);
  }
  sql += ` ORDER BY started_at DESC LIMIT 1`;

  const row = db.prepare(sql).get(...params) as Record<string, string> | undefined;
  if (!row) return null;

  return {
    meta: rowToMeta(row),
    sessionDir: row['session_dir'],
  };
}

export function getSessionById(
  sessionId: string,
): { meta: SessionMeta; sessionDir: string } | null {
  const db = getDb();
  const row = db.prepare(`SELECT * FROM sessions WHERE session_id = ?`).get(sessionId) as
    | Record<string, string>
    | undefined;
  if (!row) return null;

  return {
    meta: rowToMeta(row),
    sessionDir: row['session_dir'],
  };
}

export function deleteSessionFromDb(sessionId: string): boolean {
  const db = getDb();
  const result = db.prepare(`DELETE FROM sessions WHERE session_id = ?`).run(sessionId);
  db.prepare(`DELETE FROM search_index WHERE session_id = ?`).run(sessionId);
  return result.changes > 0;
}
