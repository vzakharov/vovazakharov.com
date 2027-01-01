import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Room, roomAt } from '@/cube/entities/world';
import { cellsFrom, METRO_FLOOR } from '@/cube/entities/world/index.test-only';
import { plantedTraits, plantedWalls } from '@/cube/features/player';

import { BULBS_MOST } from '../../lens';
import { bulbsNear } from './bulbs-near';

const ACROSS = 40;
const roomsFrom = (x: bigint, y: bigint): Room[] =>
  cellsFrom({ x, y }, ACROSS).map((cell) => ({ n: METRO_FLOOR, ...cell }));

describe('the bulbs about an eye in a tunnel', () => {
  const eye = roomAt(`${String(METRO_FLOOR)}/264347/261274`);
  const half = BigInt(ACROSS / 2);
  const rooms = roomsFrom(eye.x - half, eye.y - half);
  const { bulbs, quads } = bulbsNear(eye, rooms, plantedWalls, plantedTraits);

  it('light it, the nearest first and no more than there is place for', () => {
    assert.ok(quads.length > 0);
    assert.ok(bulbs.length > 4 && bulbs.length <= BULBS_MOST);
    const offs = bulbs.map(([x, , z]) => Math.hypot(x - 0.5, z - 0.5));
    assert.deepEqual(
      offs,
      offs.toSorted((a, b) => a - b),
    );
  });

  it('go out as they get far, rather than all at once', () => {
    const many = roomsFrom(264_288n, 261_216n);
    for (const room of many.filter((_, nth) => nth % 97 === 0)) {
      const near = bulbsNear(room, many, plantedWalls, plantedTraits).bulbs;
      if (near.length < BULBS_MOST) continue;
      const last = near.at(-1);
      assert.ok(last);
      assert.ok(Math.abs(last[3]) < 8, 'the farthest is at half its light');
    }
  });

  it('are none where no track is', () => {
    const maze = rooms.filter(
      (room) => plantedWalls.footingOf(room).sunk.length === 0,
    );
    const none = bulbsNear(eye, maze, plantedWalls, plantedTraits);
    assert.deepEqual([none.bulbs, none.quads], [[], []]);
  });
});
