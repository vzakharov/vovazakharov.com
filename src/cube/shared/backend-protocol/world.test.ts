import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { commandSchema } from './world';

describe('an order to pin a drawing', () => {
  const pin = {
    ask: 1,
    do: 'pin',
    room: '20/5/5',
    sheet: { room: '20/6/6', beat: 1 },
    strokes: [{ ink: 0, points: [1, 1] }],
  };

  it('is none without the licence it goes up under', () => {
    const agreed = { ...pin, licence: 'CC0-1.0' };
    assert.equal(commandSchema.safeParse(agreed).success, true);
    assert.equal(commandSchema.safeParse(pin).success, false);
    const another = { ...pin, licence: 'CC-BY-4.0' };
    assert.equal(commandSchema.safeParse(another).success, false);
  });
});
