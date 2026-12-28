import { execFile } from 'node:child_process';

import { asError, errorClass } from '@/kernel/shared/lib/error-class';

type HeadlessRun = {
  chromium: string;
  args: string[];
  /** Opens the timeout's message: `Printing /cv/cto/en`. */
  task: string;
  limitMs: number;
  /** Told of a first hang before the second try, so a run that recovers still says so. */
  onRetry: (timeout: string) => void;
};

/** Generous for Chromium's chatter, so a noisy page fails on its content rather than its buffer. */
const OUTPUT_LIMIT = 8 * 1024 * 1024;

const HeadlessTimeoutError = errorClass('HeadlessTimeoutError');

/**
 * Chromium's output is buffered rather than inherited, because several runs
 * share this stdout and interleaved chatter names no page. A failed exit's
 * message carries its stderr, under the command line with the page's URL; a
 * timeout carries it as its cause.
 */
async function attempt({
  chromium,
  args,
  task,
  limitMs,
}: HeadlessRun): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      chromium,
      args,
      { timeout: limitMs, maxBuffer: OUTPUT_LIMIT },
      (error, _stdout, stderr) => {
        // Chromium takes the limit's SIGTERM as a request to quit and exits 0,
        // so only `killed` tells a hang from a finished run. Overflowing the
        // buffer kills it too, under a code of its own.
        if (
          child.killed &&
          error?.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
        ) {
          reject(
            new HeadlessTimeoutError(
              `${task} timed out: Chromium was still running after ` +
                `${limitMs / 1000} s.`,
              { cause: stderr },
            ),
          );
          return;
        }

        if (error === null) {
          resolve();
          return;
        }

        reject(asError(error));
      },
    );
  });
}

/**
 * Runs Chromium to completion, and once more if it hangs past `limitMs`. Any
 * other failure would only repeat itself, so it rejects at once.
 */
export async function runHeadless(run: HeadlessRun): Promise<void> {
  try {
    await attempt(run);
  } catch (error) {
    if (!(error instanceof HeadlessTimeoutError)) throw error;

    run.onRetry(error.message);
    await attempt(run);
  }
}
