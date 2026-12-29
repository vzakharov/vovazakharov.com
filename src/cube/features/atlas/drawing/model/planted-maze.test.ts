import assert from 'node:assert/strict';
import { it } from 'node:test';

import {
  type DoorWall,
  type Room,
  roomKey,
  stepped,
  STEPS,
  turnedCorner,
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
const nobodys = () => Infinity;
const all = () => true;

it('the planted maze on a map is straight and whole while it is not laid, and says so', () => {
  const laid = mazeToDraw(FLOOR, all, nobodys);
  const slanted = ROOMS.find((room) => laid.aslantAt(room).less.length > 0);
  assert.ok(slanted !== undefined && laid.isTold());

  const room = { ...slanted };
  const unlaid = mazeToDraw(FLOOR, () => false, nobodys);
  assert.ok(unlaid.isTold(), 'nothing asked yet');
  assert.deepEqual(unlaid.aslantAt(room), UNSLANTED);
  assert.deepEqual(unlaid.halvesAt(eastOf(room)), BOTH_HALVES);
  assert.ok(!unlaid.isTold());
  assert.ok(laid.aslantAt(room).less.length > 0, 'and as it is once laid');
});

it('a room bought has every corner open to it on a map, but one the room across it had first', () => {
  const { aslantAt } = mazeToDraw(FLOOR, all, nobodys);
  const pairs = ROOMS.flatMap((square) =>
    aslantAt(square)
      .less.filter(({ isSealed }) => !isSealed)
      .map(({ corner }) => [
        stepped(square, STEPS[corner]),
        stepped(square, STEPS[turnedCorner(corner, 1)]),
      ]),
  );
  assert.ok(pairs.length > 0);
  for (const pair of pairs) {
    for (const order of [pair, pair.toReversed()]) {
      const keys = order.map((room) => roomKey(room));
      const maze = mazeToDraw(FLOOR, all, (key) =>
        keys.includes(key) ? keys.indexOf(key) : Infinity,
      );
      const [first, second] = order.map((room) =>
        maze
          .boughtAslantAt({ ...room, owner: 'me', isOwn: true })
          .more.map(({ joins }) => joins.join(' ')),
      );
      assert.ok(first !== undefined && second !== undefined);
      assert.ok(first.length > 0);
      assert.ok(second.every((joins) => !first.includes(joins)));
    }
  }
});
