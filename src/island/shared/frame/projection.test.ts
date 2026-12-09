import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Vec3 } from '@/island/shared/globe';

import { cameraAxes, NEAR, viewProjection } from './projection';

const FOV = Math.PI / 3;
const ASPECT = 1.6;

/** Clip coordinates of `point`, metres about the eye, under `matrix`. */
function clip(matrix: Float32Array, [x, y, z]: Vec3) {
  const cell = (index: number) => matrix[index] ?? Number.NaN;
  const row = (r: number) =>
    cell(r) * x + cell(4 + r) * y + cell(8 + r) * z + cell(12 + r);
  return { x: row(0), y: row(1), z: row(2), w: row(3) };
}

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} is not ${expected}`);
}

describe('cameraAxes', () => {
  it('squares screen-up to the facing and puts right on its right', () => {
    const { right, up, forward } = cameraAxes([0, 0, -1], [0, 1, 0]);
    assert.deepEqual(forward, [0, 0, -1]);
    close(right[0], 1);
    close(up[1], 1);
  });
});

describe('viewProjection', () => {
  const axes = cameraAxes([0, 0, -1], [0, 1, 0]);
  const matrix = viewProjection(axes, FOV, ASPECT);

  it('keeps depth as the near plane over the distance ahead', () => {
    for (const ahead of [NEAR, 2, 1e3, 2e7]) {
      const at = clip(matrix, [0, 0, -ahead]);
      close(at.w, ahead);
      close(at.z / at.w, NEAR / ahead);
      close(at.x, 0);
      close(at.y, 0);
    }
  });

  it("puts the field's edges on the clip square's", () => {
    const ahead = 10;
    const tall = Math.tan(FOV / 2) * ahead;
    const top = clip(matrix, [0, tall, -ahead]);
    close(top.y / top.w, 1);
    const side = clip(matrix, [tall * ASPECT, 0, -ahead]);
    close(side.x / side.w, 1);
  });
});
