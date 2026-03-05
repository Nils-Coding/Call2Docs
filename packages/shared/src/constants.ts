import { join } from 'path';

export const SESSION_STATUS = {
  RECORDING: 'recording',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;

export const DATA_PATHS = {
  projects: 'projects',
  sessions: 'sessions',
  dbFile: 'call2docs.db',
} as const;

export const AUDIO_SETTINGS = {
  sampleRate: 48000,
  channels: 2,
  bitDepth: 16,
} as const;

export function sessionDirName(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export function buildSessionPath(dataDir: string, project: string, sessionDir: string): string {
  return join(dataDir, DATA_PATHS.projects, project, DATA_PATHS.sessions, sessionDir);
}
