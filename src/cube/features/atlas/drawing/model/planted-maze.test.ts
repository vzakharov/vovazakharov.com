import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { Sold } from '@/cube/shared/backend-protocol';
import {
  type DoorWall,
  type Room,
  roomKey,
  roomsBeside,
} from '@/cube/entities/world';

import { UNSLANTED } from './aslant';
import { mazeToDraw } from './planted-maze';
import { BOTH_HALVES } from './shown';

const FLOOR = 7;
/** Rooms from the middle of that floor on. */
const ROOMS: readonly Room[] = Array.from({ length: 400 }, (_, i) => ({
  n: FLOOR,
  x: BigInt(60 + (i % 20)),
  y: BigInt(60 + Math.floor(i / 20)),
}));
const eastOf = (room: Room): DoorWall => ({ ...room, isEast: true });
const all = () => true;

/** `rooms` sold, in that order. */
const soldTo = (...rooms: Room[]): Sold =>
  new Map(
    rooms.map((room, at) => [roomKey(room), { owner: 'me', seq: at + 1 }]),
  );
const NOBODYS = soldTo();

/** The corners `room` has of the squares beside it, given the rooms `sold`, each by the sides its wall joins. */
const cornersOf = (room: Room, sold: Sold): string[] =>
  mazeToDraw(FLOOR, all, sold)
    .aslantAt(room)
    .more.map(({ joins }) => joins.join(' '));

it('the planted maze on a map is straight and whole while it is not laid, and says so', () => {
  const laid = mazeToDraw(FLOOR, all, NOBODYS);
  const slanted = ROOMS.find((room) => laid.aslantAt(room).less.length > 0);
  assert.ok(slanted !== undefined && laid.isTold());

  const room = { ...slanted };
  const unlaid = mazeToDraw(FLOOR, () => false, NOBODYS);
  assert.ok(unlaid.isTold(), 'nothing asked yet');
  assert.deepEqual(unlaid.aslantAt(room), UNSLANTED);
  assert.deepEqual(unlaid.halvesAt(eastOf(room)), BOTH_HALVES);
  assert.ok(!unlaid.isTold());
  assert.ok(laid.aslantAt(room).less.length > 0, 'and as it is once laid');
});

it('a corner open to two rooms is on a map part of the one bought first, from the sale on', () => {
  const shared = ROOMS.flatMap((square) =>
    mazeToDraw(FLOOR, all, NOBODYS)
      .aslantAt(square)
      .less.filter(({ isSealed }) => !isSealed)
      .map(({ corner, joins }) => ({
        pair: roomsBeside(square, corner),
        corner: joins.join(' '),
      })),
  );
  assert.ok(shared.length > 0);
  for (const { pair, corner } of shared) {
    const has = (sold: Sold): boolean[] =>
      pair.map((room) => cornersOf(room, sold).includes(corner));
    const [one, other] = pair;
    assert.equal(has(NOBODYS).filter(Boolean).length, 1);
    // The very rooms asked about before the sale, as a map holds them.
    assert.deepEqual(has(soldTo(one, other)), [true, false]);
    assert.deepEqual(has(soldTo(other, one)), [false, true]);
    assert.deepEqual(has(soldTo(other)), [false, true]);
  }
});
