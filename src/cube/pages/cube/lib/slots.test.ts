import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { slotKeyOf } from './slots';

describe('slotKeyOf', () => {
  const boxes = Array.from({ length: 11 }, (_, i) => ({
    room: `9/0/${String(i)}`,
    matches: 1,
  }));

  it('is a number’s for each of the first nine found, and nobody’s past them', () => {
    const keys = boxes.map(({ room }) => slotKeyOf(boxes, room));
    assert.deepEqual(keys, [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      null,
      null,
    ]);
    assert.equal(slotKeyOf(boxes, '8/0/0'), null);
  });
});
