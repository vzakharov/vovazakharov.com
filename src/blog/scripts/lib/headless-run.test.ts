import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { asError } from '@/kernel/shared/lib/error-class';

import { runHeadless } from './headless-run.ts';

// test-reads: none -- only a temporary directory

/** Roomy for a stand-in that finishes, on a machine running every other check beside it. */
const LIMIT_MS = 1000;

/**
 * Exits 0 on SIGTERM, as headless Chromium does. The sleeps are short because
 * the shell reaches its trap only between them.
 */
const HANG = "trap 'exit 0' TERM\nwhile :; do sleep 0.02; done";

const TIMED_OUT =
  'Printing /cv/dev/ru timed out: Chromium was still running after 1 s.';

describe('runHeadless', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'headless-run-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  /** Runs a stand-in whose body sees its own attempt's number as `$attempt`. */
  async function run(body: string) {
    const chromium = path.join(dir, 'chromium');
    const attempts = path.join(dir, 'attempts');

    fs.writeFileSync(
      chromium,
      `#!/bin/sh\necho x >> '${attempts}'\n` +
        `attempt=$(($(wc -l < '${attempts}')))\n${body}\n`,
      { mode: 0o755 },
    );

    const retried: string[] = [];
    const outcome = await runHeadless({
      chromium,
      args: [],
      task: 'Printing /cv/dev/ru',
      limitMs: LIMIT_MS,
      onRetry: (timeout) => {
        retried.push(timeout);
      },
    }).then(
      () => ({ outcome: 'finished' }),
      (error: unknown) => {
        const { message, cause } = asError(error);

        return { outcome: message, cause };
      },
    );

    return {
      ...outcome,
      attempts: fs.readFileSync(attempts, 'utf8').trim().split('\n').length,
      retried,
    };
  }

  it('finishes on the first try without a word', async () => {
    assert.deepEqual(await run('exit 0'), {
      outcome: 'finished',
      attempts: 1,
      retried: [],
    });
  });

  it('retries one hang and says so', async () => {
    assert.deepEqual(await run(`[ "$attempt" -gt 1 ] && exit 0\n${HANG}`), {
      outcome: 'finished',
      attempts: 2,
      retried: [TIMED_OUT],
    });
  });

  it('reports a second hang as a timeout, with what Chromium said', async () => {
    assert.deepEqual(await run(`echo "still waiting" >&2\n${HANG}`), {
      outcome: TIMED_OUT,
      cause: 'still waiting\n',
      attempts: 2,
      retried: [TIMED_OUT],
    });
  });

  it('fails on any other error at once, with what Chromium said', async () => {
    const { outcome, attempts, retried } = await run(
      'echo "no such page" >&2\nexit 1',
    );

    assert.match(outcome, /Command failed:[^]*no such page/);
    assert.deepEqual({ attempts, retried }, { attempts: 1, retried: [] });
  });
});
