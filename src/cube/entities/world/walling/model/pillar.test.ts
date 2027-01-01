import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';

import type { Quad, Room } from '../../room';
import { STRAIGHT } from '../../wall';
import { pillars } from './pillar';

const ROOM: Room = { n: 20, x: 4n, y: 6n };
const COLUMN = { halfWide: 0.05, quarterFaces: 0, flares: 0 };
const FLARED = { halfWide: 0.04, quarterFaces: 3, flares: 0.1 };
const NONE = [false, false, false, false] as const;

const standing = (
  column: typeof COLUMN,
  clear: Parameters<typeof pillars>[5] = NONE,
  foot = 0,
): Quad[] => pillars(STRAIGHT, ROOM, ROOM, column, foot, clear);

/** How far a point of a room is from its nearest corner, across the floor. */
const offCorner = ([x, , z]: Quad['corners'][0]): number =>
  Math.hypot(Math.min(x, 1 - x), Math.min(z, 1 - z));

describe('the pillars of a room', () => {
  it('stand in each of its corners, but one that is clear', () => {
    assert.equal(standing(COLUMN).length, 4 * 2);
    assert.equal(standing(COLUMN, [false, true, false, true]).length, 2 * 2);
    assert.equal(standing({ ...COLUMN, halfWide: 0 }).length, 0);
  });

  it('go from their foot to the ceiling', () => {
    for (const column of [COLUMN, FLARED]) {
      const ups = standing(column, NONE, -0.2).flatMap(({ corners }) =>
        corners.map(([, up]) => up),
      );
      assert.ok(Math.abs(Math.min(...ups) + 0.2) < 1e-9);
      assert.ok(Math.abs(Math.max(...ups) - CEILING_HEIGHT) < 1e-9);
    }
  });

  it('face away from their middles, into the room', () => {
    for (const column of [COLUMN, FLARED]) {
      for (const { corners, normal, normals } of standing(column)) {
        const [x, , z] = [0, 1, 2].map(
          (axis) => corners.reduce((sum, at) => sum + (at[axis] ?? 0), 0) / 4,
        );
        const outward = [
          Math.sign(0.5 - (x ?? 0)),
          0,
          Math.sign(0.5 - (z ?? 0)),
        ] as const;
        for (const way of [normal, ...(normals ?? [])]) {
          assert.ok(way[0] * outward[0] > -1e-9);
          assert.ok(way[2] * outward[2] > -1e-9);
        }
        assert.ok(Math.hypot(normal[0], normal[2]) > 0.1);
      }
    }
  });

  it('open out only under the ceiling', () => {
    for (const { corners } of standing(FLARED)) {
      for (const at of corners) {
        const wide = offCorner(at);
        if (at[1] < 0.3) assert.ok(Math.abs(wide - FLARED.halfWide) < 1e-9);
        if (at[1] > CEILING_HEIGHT - 1e-9)
          assert.ok(wide > FLARED.halfWide + FLARED.flares - 1e-9);
      }
    }
  });
});
