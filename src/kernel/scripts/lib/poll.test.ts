import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { poll } from './poll.ts';

const quick = { everyMs: 1, timeoutMs: 200, missing: 'never came' };

/** `value` a tick later, as a page's answer arrives. */
async function later<Value>(value: Value): Promise<Value> {
  await Promise.resolve();
  return value;
}

describe('poll', () => {
  it('resolves to the first value that is not undefined, null or false', async () => {
    const answers = [undefined, null, false, 'here'];
    let asked = 0;
    const found = await poll(async () => {
      asked += 1;
      return later(answers.shift());
    }, quick);
    assert.equal(found, 'here');
    assert.equal(asked, 4);
  });

  it('keeps a falsy value that is not false, null or undefined', async () => {
    assert.equal(await poll(async () => later(0), quick), 0);
    assert.equal(await poll(async () => later(''), quick), '');
  });

  it('rejects with `missing` once the time is up', async () => {
    await assert.rejects(
      poll(async () => later(false), { ...quick, timeoutMs: 10 }),
      { message: 'never came' },
    );
  });

  it('rejects at once when a look rejects', async () => {
    let asked = 0;
    await assert.rejects(
      poll(async () => {
        asked += 1;
        await later(undefined);
        throw new Error('page threw');
      }, quick),
      { message: 'page threw' },
    );
    assert.equal(asked, 1);
  });
});
