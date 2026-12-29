import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cross3, dot3 } from '@/gpu/shared/view';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE, WALL_HALF } from '@/cube/shared/lib/room-shape';

import { maze } from '../../maze';
import { isInnerWall, minus, roomKey } from '../../room';
import { restroomPlate } from './door';
import { planted } from './planted';
<<<<<<< HEAD:src/cube/entities/world/model/door-plate.test.ts
import { minus } from './quad';
import { restroomsFrom } from './restroom';
import { roomKey } from './room';
import { isInnerWall } from './wall-frame';
=======
import { restroomsOf } from './restroom';
>>>>>>> origin/main:src/cube/entities/world/wall/model/door-plate.test.ts

const rolled = maze(planted);

const restrooms = [7, 10, 20, 27, 58].flatMap((n) =>
  restroomsFrom(rolled, { n, x: 0n, y: 0n }, 12),
);

describe('the plate beside a restroom’s door', () => {
  it('is met with doors in each kind of wall, from either side', () => {
    const kinds = new Set(
      restrooms.map(
        ({ room, door }) =>
          `${String(door.isEast)} ${String(roomKey(room) === roomKey(door))}`,
      ),
    );
    assert.equal(kinds.size, 4);
  });

  it('is on the wall outside, clear of the doorway', () => {
    for (const { room, door } of restrooms) {
      const quads = restroomPlate(door);
      assert.ok(quads.length > 0);
      for (const { corners, room: outside } of quads) {
        assert.notEqual(roomKey(outside), roomKey(room));
        for (const [east, up, south] of corners) {
          const [along, across] = door.isEast ? [south, east] : [east, south];
          const off = Math.min(across, 1 - across);
          assert.ok(off > WALL_HALF - 1e-9 && off < WALL_HALF + 0.01 * METRE);
          assert.ok(along < DOORWAY_CUT.from);
          assert.ok(along > DOORWAY_CUT.from - 0.15 * METRE);
          assert.ok(up > 1.4 * METRE && up < 1.6 * METRE);
        }
      }
    }
  });

  it('turns every face the way it is lit from', () => {
    for (const { door } of restrooms) {
      for (const { corners, normal } of restroomPlate(door)) {
        const [a, b, , d] = corners;
        assert.ok(dot3(cross3(minus(b, a), minus(d, a)), normal) > 0);
      }
    }
  });

  it('is by no other door', () => {
    for (const { door } of restrooms) {
      const beside = { ...door, isEast: !door.isEast };
      if (isInnerWall(beside)) assert.deepEqual(restroomPlate(beside), []);
    }
  });
});
