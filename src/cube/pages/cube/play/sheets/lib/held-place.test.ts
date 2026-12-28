import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  arrivedOn,
  minus,
  plus,
  roomAt,
  sheetFacets,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { forward, viewProjection } from '../../../lens';
import { heldPlace } from './held-place';

const SCREENS = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];

/** Where on `screen` an eye that looks `ahead` from the origin sees `at`, in pixels. */
function seenAt(
  [x, y, z]: Vec3,
  matrix: Float32Array,
  screen: (typeof SCREENS)[number],
): readonly [number, number] {
  const row = (i: number): number =>
    (matrix[i] ?? Number.NaN) * x +
    (matrix[i + 4] ?? Number.NaN) * y +
    (matrix[i + 8] ?? Number.NaN) * z +
    (matrix[i + 12] ?? Number.NaN);
  const w = row(3);
  return [
    ((row(0) / w + 1) / 2) * screen.width,
    ((1 - row(1) / w) / 2) * screen.height,
  ];
}

describe('heldPlace', () => {
  it('has a sheet seen just where the page has it', () => {
    const gaze = { ...arrivedOn(2), yaw: 0, elevation: 0 };
    const ahead = forward(gaze);
    const [right, up]: [Vec3, Vec3] = [
      [0, 0, 1],
      [0, 1, 0],
    ];
    for (const screen of SCREENS) {
      const [width, left, top] = [screen.width * 0.6, 40, 25];
      const laid = { left, top, width, height: width / 0.7 };
      const [on, aside, over] = heldPlace(laid, screen);
      const centred = plus(
        plus(times(ahead, on), times(right, aside)),
        times(up, over),
      );
      const [face] = sheetFacets(
        { centred, lengthwise: up, faceward: minus([0, 0, 0], ahead) },
        1,
        roomAt('2/0/0'),
      );
      assert.ok(face);
      const aspect = screen.width / screen.height;
      const matrix = viewProjection(gaze, [0, 0, 0], aspect, 1);
      const seen = face.corners.map((at) => seenAt(at, matrix, screen));
      const foot = top + laid.height;
      const wanted = [
        [left, foot],
        [left + width, foot],
        [left + width, top],
        [left, top],
      ];
      for (const [i, at] of seen.entries()) {
        const [x = Number.NaN, y = Number.NaN] = wanted[i] ?? [];
        assert.ok(Math.hypot(at[0] - x, at[1] - y) < 0.01, `corner ${i}`);
      }
    }
  });
});
