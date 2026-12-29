import assert from 'node:assert/strict';
import test from 'node:test';

import type { Facet } from '@/cube/entities/world';

import { raised } from './raised';

/** A sheet 2 wide and 3 tall on a wall that faces south, its foot at 1 up. */
const SHEET: Facet = {
  corners: [
    [0, 1, 0],
    [2, 1, 0],
    [2, 4, 0],
    [0, 4, 0],
  ],
  normal: [0, 0, 1],
  room: { n: 7, x: 0n, y: 0n },
};

const near = (one: number, other: number): boolean =>
  Math.abs(one - other) < 1e-9;

await test('a sheet nothing pushes stays flat, whole and printed as it was', () => {
  const patches = raised(SHEET, () => 0);
  const corners = patches.flatMap((patch) => patch.corners);
  for (const [axis, from, to] of [
    [0, 0, 2],
    [1, 1, 4],
    [2, 0, 0],
  ] as const) {
    const along = corners.map((corner) => corner[axis]);
    assert.ok(near(Math.min(...along), from) && near(Math.max(...along), to));
  }
  for (const { corners: at, printed, normals } of patches) {
    for (const [nth, [x, y]] of at.entries()) {
      const [across = -1, down = -1] = printed?.[nth] ?? [];
      assert.ok(near(across, x / 2) && near(down, (4 - y) / 3));
    }
    for (const [x, y, z] of normals ?? [])
      assert.ok(near(x, 0) && near(y, 0) && near(z, 1));
  }
});

await test('one that is pushed comes off its wall there, and its light turns with it', () => {
  // A slope that rises to the right, and none the other way.
  const patches = raised(SHEET, (x) => 0.1 * x);
  for (const { corners, normals } of patches) {
    for (const [x, , z] of corners) assert.ok(near(z, 0.1 * x));
    for (const [x, y] of normals ?? []) assert.ok(x < 0 && near(y, 0));
  }
});
