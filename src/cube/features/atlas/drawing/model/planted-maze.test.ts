import assert from 'node:assert/strict';
import { it } from 'node:test';

import type { DoorWall, Room } from '@/cube/entities/world';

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

it('the planted maze on a map is straight and whole while it is not laid, and says so', () => {
  const laid = mazeToDraw(FLOOR, () => true);
  const slanted = ROOMS.find((room) => laid.aslantAt(room).less.length > 0);
  assert.ok(slanted !== undefined && laid.isTold());

  const room = { ...slanted };
  const unlaid = mazeToDraw(FLOOR, () => false);
  assert.ok(unlaid.isTold(), 'nothing asked yet');
  assert.deepEqual(unlaid.aslantAt(room), UNSLANTED);
  assert.deepEqual(unlaid.halvesAt(eastOf(room)), BOTH_HALVES);
  assert.ok(!unlaid.isTold());
  assert.ok(laid.aslantAt(room).less.length > 0, 'and as it is once laid');
});
