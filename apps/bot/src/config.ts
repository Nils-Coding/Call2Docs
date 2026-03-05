import { config as dotenvConfig } from 'dotenv';
import { resolve, join } from 'path';

const ROOT_DIR = resolve(__dirname, '../../..');

dotenvConfig({ path: join(ROOT_DIR, '.env') });

function required(key: string): string {
  const val = process.env[key];
  if (!val) {
    throw new Error(
      `Missing required env var: ${key}. ` +
        `Copy .env.example to .env and fill in the values.`,
    );
  }
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const config = {
  discord: {
    token: required('DISCORD_TOKEN'),
    clientId: required('DISCORD_CLIENT_ID'),
    guildId: process.env['DISCORD_GUILD_ID'],
  },
  dataDir: resolve(ROOT_DIR, optional('DATA_DIR', './data')),
  worker: {
    path: resolve(ROOT_DIR, optional('WORKER_PATH', './apps/worker')),
    whisperModel: optional('WHISPER_MODEL', 'base'),
    whisperDevice: optional('WHISPER_DEVICE', 'cpu'),
    whisperComputeType: optional('WHISPER_COMPUTE_TYPE', 'int8'),
  },
  logLevel: optional('LOG_LEVEL', 'info'),
} as const;
