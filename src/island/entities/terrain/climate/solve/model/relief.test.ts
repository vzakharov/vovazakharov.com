import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { reliefOf } from './relief';

const grid = { rows: 180, columns: 360 };
const at = (i: number, j: number) => i * grid.columns + j;

describe('reliefOf', () => {
  it('keeps level ground level', () => {
    const relief = reliefOf(grid, new Float32Array(180 * 360).fill(400));
    for (const h of relief) assert.ok(Math.abs(h - 400) < 1e-3);
  });

  it('spreads a single hill thin and keeps its volume', () => {
    const height = new Float32Array(180 * 360);
    height[at(90, 100)] = 2000;
    const relief = reliefOf(grid, height);
    assert.ok((relief[at(90, 100)] ?? 0) < 400);
    const volume = relief.reduce((sum, h) => sum + h, 0);
    assert.ok(Math.abs(volume - 2000) < 1);
  });

  it('keeps a range high along its length', () => {
    const height = new Float32Array(180 * 360);
    for (let i = 40; i < 140; i += 1)
      for (let j = 100; j < 104; j += 1) height[at(i, j)] = 3000;
    assert.ok((reliefOf(grid, height)[at(90, 101)] ?? 0) > 1500);
  });

  it('wraps across the date line', () => {
    const height = new Float32Array(180 * 360);
    height[at(90, 0)] = 2000;
    const relief = reliefOf(grid, height);
    assert.ok(
      Math.abs((relief[at(90, 359)] ?? 0) - (relief[at(90, 1)] ?? 0)) < 1e-3,
    );
  });
});
