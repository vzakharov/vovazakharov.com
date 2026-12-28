import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import {
  ANNA,
  freshBrowser,
  pageOf,
  room,
} from '@/cube/shared/keeping/index.test-only';

import { type UnionAnswer, unitedAside } from './drive-union-aside';
import {
  type FakeGoogle,
  fakeGoogle,
  roomsInDrive,
  TOKEN,
} from './google.test-kit';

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
      // As a browser tells of a script it could not load: with no message.
      worker.dispatchEvent(new Event('error'));
    });
    assert.deepEqual(await unitedAside(ASKED), { gained: null, both: null });
    assert.deepEqual(await roomsInDrive(google), [1]);
    assert.equal(reported.length, 1);
    assert.match(String(reported[0]), /could not be loaded/u);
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
