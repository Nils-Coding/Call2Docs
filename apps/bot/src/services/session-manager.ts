import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import type { VoiceConnection } from '@discordjs/voice';
import {
  type SessionMeta,
  type TagMarker,
  sessionDirName,
  buildSessionPath,
} from '@call2docs/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';

export interface ActiveSession {
  meta: SessionMeta;
  connection: VoiceConnection;
  sessionDir: string;
  audioChunks: Buffer[];
  pcmStream?: NodeJS.WritableStream;
}

const activeSessions = new Map<string, ActiveSession>();

export function getActiveSession(guildId: string): ActiveSession | undefined {
  return activeSessions.get(guildId);
}

export function hasActiveSession(guildId: string): boolean {
  return activeSessions.has(guildId);
}

export function createSession(
  guildId: string,
  channelId: string,
  project: string,
  startedBy: string,
  connection: VoiceConnection,
): ActiveSession {
  if (activeSessions.has(guildId)) {
    throw new Error('A session is already active in this guild');
  }

  const now = new Date();
  const dirName = sessionDirName(now);
  const sessionId = `${project}-${dirName}`;
  const sessionDir = buildSessionPath(config.dataDir, project, dirName);

  mkdirSync(sessionDir, { recursive: true });

  const meta: SessionMeta = {
    sessionId,
    project,
    guildId,
    channelId,
    startedBy,
    startedAt: now.toISOString(),
    participants: [],
    tags: [],
    status: 'recording',
  };

  const session: ActiveSession = {
    meta,
    connection,
    sessionDir,
    audioChunks: [],
  };

  activeSessions.set(guildId, session);
  logger.info('Session created', { sessionId, project, guildId });

  return session;
}

export function addTag(guildId: string, text: string, addedBy: string): TagMarker | null {
  const session = activeSessions.get(guildId);
  if (!session) return null;

  const startTime = new Date(session.meta.startedAt).getTime();
  const tag: TagMarker = {
    text,
    timestamp: new Date().toISOString(),
    offsetMs: Date.now() - startTime,
    addedBy,
  };

  session.meta.tags.push(tag);
  logger.info('Tag added', { sessionId: session.meta.sessionId, tag: text });
  return tag;
}

export function addParticipant(guildId: string, userId: string): void {
  const session = activeSessions.get(guildId);
  if (!session) return;
  if (!session.meta.participants.includes(userId)) {
    session.meta.participants.push(userId);
  }
}

export function endSession(guildId: string): ActiveSession | null {
  const session = activeSessions.get(guildId);
  if (!session) return null;

  session.meta.endedAt = new Date().toISOString();
  session.meta.status = 'processing';

  writeFileSync(
    resolve(session.sessionDir, 'index.json'),
    JSON.stringify(session.meta, null, 2),
  );

  activeSessions.delete(guildId);
  logger.info('Session ended', { sessionId: session.meta.sessionId });
  return session;
}

export function updateSessionMeta(sessionDir: string, updates: Partial<SessionMeta>): void {
  const metaPath = resolve(sessionDir, 'index.json');
  if (!existsSync(metaPath)) return;

  const existing: SessionMeta = JSON.parse(
    readFileSync(metaPath, 'utf-8'),
  );
  const updated = { ...existing, ...updates };
  writeFileSync(metaPath, JSON.stringify(updated, null, 2));
}
