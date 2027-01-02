import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { film, flung, WATER_FALLS } from './wet';

const room = { n: 9, x: 4n, y: 4n };
const WATER = { stuff: 'plastic', tint: 0x57_c1_e1 } as const;

const flat = (across: number, down: number) => [across, 0.001, down] as const;

describe('water lying on a floor', () => {
  it('is a flat film as wide as it is told, seen from above', () => {
    const quads = film(room, flat, [0.1, 0.05], WATER);
    assert.equal(quads.length, 3);
    const corners = quads.flatMap((quad) => quad.corners);
    for (const [across, up, down] of corners) {
      assert.equal(up, 0.001);
      assert.ok(Math.hypot(across / 0.1, down / 0.05) < 1 + 1e-9);
    }
    for (const { normal } of quads) assert.ok(normal[1] > 0.99);
  });

  it('is gone once it is dry', () => {
    assert.deepEqual(film(room, flat, [0, 0.05], WATER), []);
  });
});

const thrown = { way: 0, out: 0.1, up: 0.3, size: 0.004 };
const dropAt = (s: number) => flung(room, [0.5, 0.1, 0.5], thrown, s, WATER);

/** How far east the middle of the drop is at second `s`, and how high. */
const middle = (s: number): readonly [number, number] => {
  const corners = dropAt(s).flatMap((quad) => quad.corners);
  const mean = (axis: 0 | 1): number =>
    corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length;
  return [mean(0), mean(1)];
};

describe('a drop of it', () => {
  it('is nowhere before it is thrown, nor once it is down', () => {
    assert.deepEqual(dropAt(0), []);
    const lands = (thrown.up + Math.hypot(thrown.up, 0.632)) / WATER_FALLS;
    assert.ok(dropAt(lands - 0.05).length > 0);
    assert.deepEqual(dropAt(lands + 0.05), []);
  });

  it('goes the way it is thrown, up and then down', () => {
    const [early, later] = [middle(0.1), middle(0.3)];
    assert.ok(early[0] > 0.5 && later[0] > early[0]);
    assert.ok(early[1] > 0.1 && later[1] < early[1]);
  });
});
