import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NINE_ROOMS } from './around';
import { roomFlags } from './flags';
import { RESTROOM_SCHEMES } from './schemes';

const dark = () => false;
const lit = () => true;

describe('roomFlags', () => {
  it('gives the lamps of each of the nine rooms a bit, north-west first', () => {
    assert.deepEqual(
      NINE_ROOMS.map((which) =>
        roomFlags({
          isLit: (...at) => String(at) === String(which),
          scheme: null,
          ground: 'level',
        }),
      ),
      NINE_ROOMS.map((_, place) => 2 ** place),
    );
  });

  it('keeps a restroom clear of all of them', () => {
    assert.equal(
      roomFlags({ isLit: dark, scheme: 0, ground: 'level' }),
      2 ** NINE_ROOMS.length,
    );
  });

  it('numbers a restroom’s scheme in four bits over that', () => {
    const last = RESTROOM_SCHEMES.length - 1;
    assert.ok(last < 16);
    assert.equal(
      roomFlags({ isLit: lit, scheme: last, ground: 'level' }) -
        roomFlags({ isLit: lit, scheme: 0, ground: 'level' }),
      last * 2 ** (NINE_ROOMS.length + 1),
    );
  });

  it('counts how far down the floor is in two bits over those', () => {
    const grounds = (['level', 'pit', 'tunnel'] as const).map((ground) =>
      roomFlags({ isLit: dark, scheme: null, ground }),
    );
    assert.deepEqual(
      grounds,
      [0, 1, 2].map((ground) => ground * 2 ** (NINE_ROOMS.length + 5)),
    );
  });
});
