import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { WALL_HALF } from '@/cube/shared/lib/room-shape';
import type { Sides } from '@/cube/shared/lib/sides';
import {
  beforeSlant,
  CORNERS,
  type InRoom,
  type Setting,
  squareWalls,
} from '@/cube/entities/world';
import { slantedWalls } from '@/cube/entities/world/index.test-only';

import { cellMiddle, CELLS, type Floor, floorOf } from './floor';

const SHUT: Sides = [true, true, true, true];

const floorWith = (walls: ReturnType<typeof squareWalls>): Floor => {
  const setting: Setting = {
    room: { n: 4, x: 3n, y: 5n },
    ...walls,
    doors: [false, false, false, false],
    hole: null,
    grain: 0,
    plenty: 1,
    isRestroom: false,
    isByTrack: false,
    dress: 4,
  };
  return floorOf({ setting, quads: [], tall: 0.2 });
};

const PLACES: readonly InRoom[] = Array.from(
  { length: CELLS ** 2 },
  (_, nth) => ({
    u: cellMiddle(nth % CELLS),
    v: cellMiddle(Math.floor(nth / CELLS)),
  }),
);

describe('floorOf', () => {
  it('has nowhere to be past a slanted wall, and before it no more room than there is up to it', () => {
    const square = floorWith(squareWalls(SHUT));
    for (const corner of CORNERS) {
      const cut = floorWith(slantedWalls(SHUT, corner));
      for (const [cell, at] of PLACES.entries()) {
        const before = Math.max(0, beforeSlant(at, corner) - WALL_HALF);
        const whole = square.clear[cell] ?? 0;
        assert.ok(
          Math.abs((cut.clear[cell] ?? 0) - Math.min(whole, before)) < 1e-6,
        );
      }
    }
  });
});
