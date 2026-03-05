import { createWriteStream, openSync, writeSync, closeSync, type WriteStream } from 'fs';
import { resolve } from 'path';
import { Transform } from 'stream';
import { EndBehaviorType, type VoiceConnection } from '@discordjs/voice';
import { AUDIO_SETTINGS } from '@call2docs/shared';
import { logger } from '../logger.js';
import { addParticipant } from './session-manager.js';
import type { ActiveSession } from './session-manager.js';

/**
 * Audio recording strategy:
 *
 * Discord delivers per-user Opus streams. We subscribe to each user's audio,
 * decode Opus→PCM via prism-media, and write all PCM data into a single
 * interleaved raw file. After recording stops we prepend a WAV header.
 *
 * Limitations:
 * - No per-speaker diarization at recording time (all mixed into one stream)
 * - Silence gaps between speakers may cause slight timing drift
 * - If a user's stream errors, we log and continue with others
 * - prism-media is required for valid PCM audio; without it, recording is skipped
 */

const HEADER_SIZE = 44;

interface UserStream {
  opusSubscription: ReturnType<ReturnType<VoiceConnection['receiver']['subscribe']>['on']>;
  decoder: Transform;
}

export class AudioRecorder {
  private fileStream: WriteStream | null = null;
  private audioPath: string;
  private userStreams = new Map<string, UserStream>();
  private totalBytes = 0;
  private isRecording = false;
  private prismAvailable = false;
  private OpusDecoder: (typeof import('prism-media'))['opus']['Decoder'] | null = null;

  constructor(
    private session: ActiveSession,
    private connection: VoiceConnection,
  ) {
    this.audioPath = resolve(session.sessionDir, 'audio.wav');
  }

  async start(): Promise<string> {
    if (this.isRecording) return this.audioPath;

    try {
      const prism = await import('prism-media');
      this.OpusDecoder = prism.opus.Decoder;
      this.prismAvailable = true;
    } catch {
      logger.error(
        'prism-media is not installed. Audio recording will not produce valid WAV files. ' +
          'Install it with: npm install prism-media',
      );
      this.prismAvailable = false;
    }

    this.isRecording = true;
    this.fileStream = createWriteStream(this.audioPath);
    const placeholder = Buffer.alloc(HEADER_SIZE);
    this.fileStream.write(placeholder);

    const receiver = this.connection.receiver;

    receiver.speaking.on('start', (userId) => {
      if (this.userStreams.has(userId)) return;
      this.subscribeUser(userId);
    });

    logger.info('Audio recording started', {
      sessionId: this.session.meta.sessionId,
      path: this.audioPath,
      prismAvailable: this.prismAvailable,
    });

    return this.audioPath;
  }

  private subscribeUser(userId: string): void {
    if (!this.prismAvailable || !this.OpusDecoder) {
      logger.warn('Skipping user audio subscription — prism-media not available', { userId });
      return;
    }

    try {
      const opusStream = this.connection.receiver.subscribe(userId, {
        end: { behavior: EndBehaviorType.AfterSilence, duration: 1000 },
      });

      const decoder = new this.OpusDecoder({
        rate: AUDIO_SETTINGS.sampleRate,
        channels: AUDIO_SETTINGS.channels,
        frameSize: 960,
      });

      opusStream.pipe(decoder);
      decoder.on('data', (chunk: Buffer) => this.writeChunk(chunk));
      decoder.on('error', (err) => {
        logger.warn('Decoder error for user, continuing', { userId, error: err.message });
      });
      opusStream.on('end', () => {
        this.userStreams.delete(userId);
        logger.debug('User stream ended', { userId });
      });

      this.userStreams.set(userId, { opusSubscription: opusStream as never, decoder });
      logger.debug('Subscribed to user audio', { userId });

      addParticipant(this.session.meta.guildId, userId);
    } catch (err) {
      logger.error('Failed to subscribe to user audio', {
        userId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private writeChunk(chunk: Buffer): void {
    if (!this.isRecording || !this.fileStream) return;
    this.fileStream.write(chunk);
    this.totalBytes += chunk.length;
  }

  async stop(): Promise<string> {
    this.isRecording = false;

    for (const [, streams] of this.userStreams) {
      try {
        streams.decoder.destroy();
      } catch {
        /* ignore cleanup errors */
      }
    }
    this.userStreams.clear();

    return new Promise((resolve_) => {
      if (!this.fileStream) {
        resolve_(this.audioPath);
        return;
      }

      this.fileStream.end(() => {
        this.writeWavHeader();
        logger.info('Audio recording stopped', {
          sessionId: this.session.meta.sessionId,
          bytes: this.totalBytes,
        });
        resolve_(this.audioPath);
      });
    });
  }

  private writeWavHeader(): void {
    const fd = openSync(this.audioPath, 'r+');

    const header = Buffer.alloc(HEADER_SIZE);
    const dataSize = this.totalBytes;
    const { sampleRate, channels, bitDepth } = AUDIO_SETTINGS;
    const byteRate = (sampleRate * channels * bitDepth) / 8;
    const blockAlign = (channels * bitDepth) / 8;

    header.write('RIFF', 0);
    header.writeUInt32LE(36 + dataSize, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitDepth, 34);
    header.write('data', 36);
    header.writeUInt32LE(dataSize, 40);

    writeSync(fd, header, 0, HEADER_SIZE, 0);
    closeSync(fd);
  }
}
