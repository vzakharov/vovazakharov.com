import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BODY_RADIUS, EYE_HEIGHT } from '@/cube/shared/lib/body';
import { PIER_WIDE } from '@/cube/shared/structure';
import {
  maze,
  mazeBuilt,
  METRO_FLOOR,
  planted,
  type Pose,
  type Room,
  roomKey,
} from '@/cube/entities/world';

import { walk } from './body';

const walls = mazeBuilt(maze(planted));

/** The room west of an arch into Qivseh Lane. */
const WEST: Room = { n: METRO_FLOOR, x: 127_832n, y: 192_274n };
const EAST: Room = { ...WEST, x: WEST.x + 1n };

const from = (v: number): Pose => ({
  ...WEST,
  u: 0.7,
  v,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
  elevation: 0,
});

describe('walk through an arch', () => {
  it('goes through anywhere between its piers', () => {
    assert.ok(walls.isArch({ ...WEST, isEast: true }));
    const clear = PIER_WIDE + BODY_RADIUS + 0.001;
    for (const v of [clear, 0.2, 0.5, 0.8, 1 - clear]) {
      const end = walk(from(v), 0.6, 0, walls);
      assert.equal(roomKey(end), roomKey(EAST), `${v}`);
      assert.ok(Math.abs(end.v - v) < 1e-9);
    }
  });

  it('is turned aside by a pier', () => {
    const beside = PIER_WIDE + BODY_RADIUS - 0.005;
    for (const v of [beside, 1 - beside]) {
      const end = walk(from(v), 0.3, 0, walls);
      assert.ok(Math.min(end.v, 1 - end.v) > beside);
    }
  });
});
