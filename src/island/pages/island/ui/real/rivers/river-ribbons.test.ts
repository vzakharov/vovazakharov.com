import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R, unit } from '@/island/shared/globe';
import { type RiverNetwork, riverWidth } from '@/island/entities/terrain';

import { RIBBON_FLOATS, riverRibbons } from './river-ribbons';

/** Two rivers of three and two stations, the segment between them left out. */
const stations = Float64Array.from(
  [
    [...unit([1, 0, 0]), 300, 0],
    [...unit([1, 0.001, 0]), 200, 400],
    [...unit([1, 0.002, 0.0005]), 100, 900],
    [...unit([0, 1, 0]), 50, 100],
    [...unit([0.001, 1, 0]), 0, 100],
  ].flat(),
);
const segments = Int32Array.from([0, 1, 1, 3, 0]);
const network: RiverNetwork = {
  gridLevel: 0,
  reach: 0,
  full: 0,
  stations,
  cells: new Int32Array(),
  starts: new Int32Array(1),
  segments,
  lakeCells: new Int32Array(),
  lakeShores: new Float32Array(),
};
const { vertices, indices } = riverRibbons(network);
const vertex = (k: number) => [
  ...vertices.subarray(k * RIBBON_FLOATS, (k + 1) * RIBBON_FLOATS),
];

describe("a network's ribbons", () => {
  it('draws two triangles a segment and none across two rivers', () => {
    assert.equal(vertices.length, 5 * 2 * RIBBON_FLOATS);
    assert.deepEqual(
      [...indices],
      [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 6, 7, 8, 8, 7, 9],
    );
  });

  it("places a station at its water's height to under a millimetre", () => {
    const placed = vertex(2);
    const [x] = unit([1, 0.001, 0]);
    assert.ok(
      Math.abs((placed[0] ?? 0) + (placed[3] ?? 0) - x * (R + 200)) < 1e-3,
    );
    assert.equal(placed[10], 200);
  });

  it("gives a station's two vertices opposite banks square to the river", () => {
    const bank = vertex(2).slice(6, 9);
    assert.ok(Math.abs(Math.hypot(...bank) - 1) < 1e-6);
    assert.deepEqual(
      vertex(3).slice(6, 9),
      bank.map((x) => -x),
    );
    // The river runs along y there, the planet's centre along x.
    assert.ok(Math.abs(bank[0] ?? 0) < 1e-2 && Math.abs(bank[1] ?? 0) < 0.3);
    assert.equal(vertex(2)[9], Math.fround(riverWidth(400) / 2));
  });
});
