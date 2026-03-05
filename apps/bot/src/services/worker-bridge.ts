import { execFile } from 'child_process';
import { resolve } from 'path';
import type { WorkerRequest, WorkerResponse } from '@call2docs/shared';
import { config } from '../config.js';
import { logger } from '../logger.js';

const EMPTY_SUMMARY = (req: WorkerRequest) => ({
  sessionId: req.sessionId,
  project: req.project,
  date: '',
  bulletPoints: [],
  keywords: [],
});

function errorResponse(request: WorkerRequest, error: string): WorkerResponse {
  return {
    success: false,
    error,
    keywords: [],
    segments: [],
    summary: EMPTY_SUMMARY(request),
    todos: [],
    decisions: [],
  };
}

/**
 * Bridge to the Python worker process.
 *
 * Invokes the worker CLI as a child process with JSON on stdin,
 * receives JSON result on stdout. This keeps the architecture simple
 * and avoids needing a separate HTTP service for the MVP.
 */
export function invokeWorker(request: WorkerRequest): Promise<WorkerResponse> {
  const workerScript = resolve(config.worker.path, 'call2docs_worker', 'cli.py');
  const pythonBin = process.env['PYTHON_BIN'] || 'python3';

  logger.info('Invoking worker', { sessionId: request.sessionId, audioPath: request.audioPath });

  return new Promise((resolve_) => {
    const child = execFile(
      pythonBin,
      [workerScript, '--json'],
      {
        cwd: resolve(config.worker.path),
        env: { ...process.env },
        maxBuffer: 50 * 1024 * 1024,
        timeout: 600_000,
      },
      (error, stdout, stderr) => {
        if (stderr) {
          logger.debug('Worker stderr', { stderr: stderr.slice(0, 2000) });
        }

        if (error) {
          logger.error('Worker process failed', { error: error.message });
          resolve_(errorResponse(request, `Worker failed: ${error.message}`));
          return;
        }

        try {
          const result = JSON.parse(stdout) as WorkerResponse;
          logger.info('Worker completed', {
            sessionId: request.sessionId,
            success: result.success,
          });
          resolve_(result);
        } catch (parseErr) {
          logger.error('Failed to parse worker output', {
            error: parseErr instanceof Error ? parseErr.message : String(parseErr),
            stdout: stdout.slice(0, 500),
          });
          resolve_(errorResponse(request, 'Failed to parse worker response'));
        }
      },
    );

    if (child.stdin) {
      child.stdin.write(JSON.stringify(request));
      child.stdin.end();
    }
  });
}
