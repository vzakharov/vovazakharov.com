import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NINE_ROOMS } from './around';
import { MOST_LOOKS, roomFlags } from './flags';
import { RESTROOM_SCHEMES } from './schemes';

const dark = () => false;
const lit = () => true;

describe('roomFlags', () => {
  it('gives the lamps of each of the nine rooms a bit, north-west first', () => {
    assert.deepEqual(
      NINE_ROOMS.map((which) =>
        roomFlags({
          isLit: (...at) => String(at) === String(which),
          lookNumber: 0,
          roomKind: 'maze',
        }),
      ),
      NINE_ROOMS.map((_, place) => 2 ** place),
    );
  });

  it('counts what it is in three bits over those, one of the maze’s own first', () => {
    const kinds = (
      ['maze', 'restroom', 'pit', 'tunnel', 'station'] as const
    ).map((roomKind) => roomFlags({ isLit: dark, lookNumber: 0, roomKind }));
    assert.deepEqual(
      kinds,
      [0, 1, 2, 3, 4].map((kind) => kind * 2 ** NINE_ROOMS.length),
    );
  });

  it('numbers its look in all the bits that are left', () => {
    assert.ok(RESTROOM_SCHEMES.length <= MOST_LOOKS);
    const last = MOST_LOOKS - 1;
    const room = { isLit: lit, roomKind: 'station' } as const;
    assert.equal(
      roomFlags({ ...room, lookNumber: last }) -
        roomFlags({ ...room, lookNumber: 0 }),
      last * 2 ** (NINE_ROOMS.length + 3),
    );
  });
});
