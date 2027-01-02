import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { later } from './later';

/** Something to be sent for, whose sendings are counted and ended by hand, on a clock moved by hand. */
function sent() {
  let now = 60_000;
  mock.method(performance, 'now', () => now);
  const reported: unknown[] = [];
  Object.assign(globalThis, {
    reportError: (error: unknown) => reported.push(error),
  });
  const sendings: Array<PromiseWithResolvers<{ thing: string }>> = [];
  const thing = later(async () => {
    const sending = Promise.withResolvers<{ thing: string }>();
    sendings.push(sending);
    return sending.promise;
  });
  return {
    thing,
    reported,
    sendings,
    pass: (ms: number) => {
      now += ms;
    },
  };
}

/** Lets what has been settled be heard of. */
const heard = async (): Promise<void> => {
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
};

describe('later', () => {
  afterEach(() => {
    mock.restoreAll();
    Reflect.deleteProperty(globalThis, 'reportError');
  });

  it('is sent for by the first look, and once however many look', async () => {
    const { thing, sendings } = sent();
    assert.equal(sendings.length, 0);
    assert.equal(thing.now(), null);
    assert.equal(thing.now(), null);
    const here = thing.here();
    assert.equal(sendings.length, 1);
    sendings[0]?.resolve({ thing: 'came' });
    assert.deepEqual(await here, { thing: 'came' });
    assert.deepEqual(thing.now(), { thing: 'came' });
    assert.equal(sendings.length, 1);
  });

  it('is sent for again after a failure, but not by the very next frame', async () => {
    const { thing, sendings, reported, pass } = sent();
    thing.now();
    sendings[0]?.reject(new Error('offline'));
    await heard();
    assert.equal(reported.length, 1);
    pass(16);
    assert.equal(thing.now(), null);
    assert.equal(sendings.length, 1);
    pass(5000);
    assert.equal(thing.now(), null);
    assert.equal(sendings.length, 2);
    sendings[1]?.resolve({ thing: 'came' });
    await heard();
    assert.deepEqual(thing.now(), { thing: 'came' });
  });

  it('tells whoever waits for it that it failed', async () => {
    const { thing, sendings, reported } = sent();
    const here = thing.here();
    sendings[0]?.reject(new Error('offline'));
    await assert.rejects(here, /offline/);
    assert.equal(reported.length, 0);
  });
});
