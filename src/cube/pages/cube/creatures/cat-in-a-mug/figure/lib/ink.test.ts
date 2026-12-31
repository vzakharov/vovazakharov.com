import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { minus, plus, times, type Vec3 } from '@/cube/entities/world';
import { about, turned } from '@/cube/features/happenings';

import { type Placing, settled } from './ink';

const POINTS: readonly Vec3[] = [
  [0, 0, 0],
  [306, 812, 0],
  [-262, 1545, -485],
  [30, -26, 2100],
];

await describe('a settled placing', async () => {
  await it('puts every point where the placing itself does, wherever that has the origin', () => {
    const turn = turned(about([0, 1, 0], 2.1), about([0, 0, 1], -0.4));
    const place: Placing = ([x, y, z]) =>
      plus([0.4, 0.1, 0.7], turn(times([x * 0.05, y, z], 1 / 6000)));
    const at = settled(place);
    for (const point of POINTS) {
      const [east, up, south] = minus(at(point), place(point));
      assert.ok(Math.hypot(east, up, south) < 1e-12, String(point));
    }
  });
});
