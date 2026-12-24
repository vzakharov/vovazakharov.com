/**
 * One headless Chromium, run to completion inside a time limit.
 *
 * **A Chromium stopped at its limit exits 0**, because it takes `execFile`'s
 * SIGTERM as a request to shut down cleanly. The exit code therefore reads as a
 * finished run, and only `child.killed` tells a hang from one.
 */

/* eslint-disable no-console -- the calling script's output is its interface,
   and a retried hang is what a human reads a green run's log for. The rule
   stays `error` in the app, where a stray log ships to a user. */

import { execFile } from 'node:child_process';

import { errorClass } from '@/kernel/shared/lib/error-class';

type HeadlessRun = {
  chromium: string;
  args: string[];
  /** What the run is doing, as its failure opens: `Printing /cv/cto/en`. */
  task: string;
  limitMs: number;
};

/** Generous for Chromium's chatter, so a noisy page fails on its content rather than its buffer. */
const OUTPUT_LIMIT = 8 * 1024 * 1024;

const HeadlessTimeoutError = errorClass('HeadlessTimeoutError');

/**
 * Its output is buffered rather than inherited: several runs share this stdout,
 * and interleaved chatter names no page. A failure carries the whole command
 * line, the page's URL included, so the buffer is worth reading only when there
 * is one.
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
      (error) => {
        // Overflowing the buffer kills the child too, under a code of its own.
        if (
          child.killed &&
          error?.code !== 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
        ) {
          reject(
            new HeadlessTimeoutError(
              `${task} timed out: Chromium was still running after ` +
                `${limitMs / 1000} s.`,
            ),
          );
          return;
        }

        if (error === null) {
          resolve();
          return;
        }

        // `ExecFileException` is an `Error` by shape and not by construction,
        // so it is rewrapped for callers that expect a real one. Its message
        // already carries the command line and Chromium's stderr.
        reject(new Error(error.message, { cause: error }));
      },
    );
  });
}

/**
 * Runs Chromium, and once more if it hangs. Only a hang earns the second try,
 * and a second hang rejects: any other failure would fail the same way again.
 */
export async function runHeadless(run: HeadlessRun): Promise<void> {
  try {
    await attempt(run);
  } catch (error) {
    if (!(error instanceof HeadlessTimeoutError)) throw error;

    console.warn(`  ${error.message} Trying once more.`);
    await attempt(run);
  }
}
