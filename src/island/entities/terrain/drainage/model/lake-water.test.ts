import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cellAt, cellPoint } from './drainage-grid';
import { lakeShown, lakeWaterAt } from './lake-water';
import type { RiverNetwork } from './network';

const level = 6;
const lake = cellAt(level, [1, 0.1, 0.2]);
const ring = [-1, 0, 1]
  .flatMap((dv) => [-1, 0, 1].map((du) => [du, dv] as const))
  .filter(([du, dv]) => du !== 0 || dv !== 0)
  .map(([du, dv]) => cellAt(level, cellPoint(level, lake, du, dv)))
  .toSorted((a, b) => a - b);

/** One lake cell, its shore at 300 m over ground at 280 m, rimmed all round. */
const network: RiverNetwork = {
  gridLevel: level,
  reach: 0,
  full: 1,
  stations: new Float64Array(),
  cells: new Int32Array(),
  starts: Int32Array.of(0),
  segments: new Int32Array(),
  lakeCells: Int32Array.of(lake),
  lakeShores: Float32Array.of(300),
  lakeGrounds: Float32Array.of(280),
  rimCells: Int32Array.from(ring),
  rimShores: Float32Array.from(ring, () => 300),
};

describe('lake water', () => {
  it('reads the blend the sheets draw wherever the point falls in its cell', () => {
    for (const [du, dv] of [
      [0, 0],
      [0.3, -0.2],
      [-0.45, 0.4],
    ] as const) {
      const water = lakeWaterAt(network, cellPoint(level, lake, du, dv));
      assert.ok(water);
      const shown = lakeShown(network, lake, du, dv);
      assert.equal(water.level, 300);
      // `cellPoint` steps along chords, the lookup reads face coordinates:
      // they part in the second order, a thousandth of a cell here.
      assert.ok(Math.abs(water.shows - shown.shows) < 0.01);
      assert.ok(Math.abs(water.column - shown.column) < 0.05);
    }
  });

  it('shows whole over the lake and fades out across its rim', () => {
    const rim = ring[0] ?? 0;
    const shows = (du: number) =>
      lakeWaterAt(network, cellPoint(level, rim, du, 0))?.shows ?? -1;
    assert.equal(lakeWaterAt(network, cellPoint(level, lake, 0, 0))?.shows, 1);
    assert.equal(shows(0), 0.5);
    const out = cellAt(level, cellPoint(level, rim, -1, -1));
    assert.equal(lakeWaterAt(network, cellPoint(level, out, 0, 0)), null);
  });
});
