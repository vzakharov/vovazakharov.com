import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { z } from 'zod';

import { unpack } from '@/cube/shared/console';
import {
  ANNA,
  freshBrowser,
  pageOf,
  room,
} from '@/cube/shared/keeping/index.test-only';

import { type UnionAnswer, unitedAside } from './drive-union-aside';
import { type FakeGoogle, fakeGoogle, TOKEN } from './google.test-kit';

const ASKED = { drive: TOKEN, player: ANNA, isLast: false };

/** Has every worker started from now on do `what` once it is asked something. */
function workersThat(what: (worker: EventTarget) => void): void {
  class FakeWorker extends EventTarget {
    postMessage(): void {
      queueMicrotask(() => {
        what(this);
      });
    }

    readonly terminate = (): void => undefined;
  }
  Object.assign(globalThis, { Worker: FakeWorker });
}

let google: FakeGoogle;
let reported: unknown[];

beforeEach(async () => {
  freshBrowser();
  google = fakeGoogle();
  reported = [];
  Object.assign(globalThis, {
    reportError: (error: unknown) => reported.push(error),
  });
  await (await pageOf(ANNA)).see([room(1)]);
});

afterEach(() => {
  mock.restoreAll();
});

describe('saving to Drive aside', () => {
  it('is done by the page where the worker cannot start, which is reported', async () => {
    workersThat((worker) => {
      worker.dispatchEvent(
        Object.assign(new Event('error'), { message: 'no such script' }),
      );
    });
    assert.deepEqual(await unitedAside(ASKED), { gained: null, both: null });
    const { kept } = z
      .object({ kept: z.string() })
      .parse(JSON.parse(google.folder.get('local-kept.json') ?? ''));
    assert.deepEqual(await unpack(kept), { seen: [room(1)], switches: [] });
    assert.equal(reported.length, 1);
  });

  it('fails where the worker did, and leaves Drive as it is', async () => {
    const failed: UnionAnswer = { failed: 'Google Drive answered 503' };
    workersThat((worker) => {
      worker.dispatchEvent(new MessageEvent('message', { data: failed }));
    });
    await assert.rejects(unitedAside(ASKED), /503/);
    assert.deepEqual(google.changes, []);
  });
});
