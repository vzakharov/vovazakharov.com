/**
 * What becomes of a Chromium that hangs, against a stand-in that takes SIGTERM
 * the way headless Chromium does: by exiting 0.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  afterEach,
  beforeEach,
  describe,
  it,
  type TestContext,
} from 'node:test';

import { asError } from '@/kernel/shared/lib/error-class';

import { runHeadless } from './headless-run.ts';

/** Roomy for a stand-in that finishes, on a machine running every other check beside it. */
const LIMIT_MS = 1000;

/** Polls in short sleeps, so the shell reaches its trap rather than sitting out one long child. */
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
  async function run(t: TestContext, body: string) {
    const chromium = path.join(dir, 'chromium');
    const attempts = path.join(dir, 'attempts');

    fs.writeFileSync(
      chromium,
      `#!/bin/sh\necho x >> '${attempts}'\n` +
        `attempt=$(($(wc -l < '${attempts}')))\n${body}\n`,
      { mode: 0o755 },
    );

    const logged: string[] = [];
    t.mock.method(console, 'warn', (line: string) => {
      logged.push(line);
    });

    const outcome = await runHeadless({
      chromium,
      args: [],
      task: 'Printing /cv/dev/ru',
      limitMs: LIMIT_MS,
    }).then(
      () => 'finished',
      (error: unknown) => asError(error).message,
    );

    return {
      outcome,
      attempts: fs.readFileSync(attempts, 'utf8').trim().split('\n').length,
      logged,
    };
  }

  it('finishes on the first try without a word', async (t) => {
    assert.deepEqual(await run(t, 'exit 0'), {
      outcome: 'finished',
      attempts: 1,
      logged: [],
    });
  });

  it('retries one hang and logs it', async (t) => {
    assert.deepEqual(await run(t, `[ "$attempt" -gt 1 ] && exit 0\n${HANG}`), {
      outcome: 'finished',
      attempts: 2,
      logged: [`  ${TIMED_OUT} Trying once more.`],
    });
  });

  it('reports a second hang as a timeout, never as a finished run', async (t) => {
    assert.deepEqual(await run(t, HANG), {
      outcome: TIMED_OUT,
      attempts: 2,
      logged: [`  ${TIMED_OUT} Trying once more.`],
    });
  });

  it('fails on any other error at once, with what Chromium said', async (t) => {
    const { outcome, attempts, logged } = await run(
      t,
      'echo "no such page" >&2\nexit 1',
    );

    assert.match(outcome, /Command failed:[^]*no such page/);
    assert.deepEqual({ attempts, logged }, { attempts: 1, logged: [] });
  });
});
