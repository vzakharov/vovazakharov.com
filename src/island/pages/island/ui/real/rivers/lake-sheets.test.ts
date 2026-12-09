import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cellAt,
  cellPoint,
  type RiverNetwork,
} from '@/island/entities/terrain';

import { LAKE_FLOATS, lakeSheets } from './lake-sheets';

const level = 6;
const lake = cellAt(level, [1, 0.1, 0.2]);
const rim = [-1, 0, 1]
  .flatMap((dv) => [-1, 0, 1].map((du) => [du, dv] as const))
  .filter(([du, dv]) => du !== 0 || dv !== 0)
  .map(([du, dv]) => cellAt(level, cellPoint(level, lake, du, dv)))
  .toSorted((a, b) => a - b);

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
  rimCells: Int32Array.from(rim),
  rimShores: Float32Array.from(rim, () => 300),
};

/** Per vertex of the lake cell's sheet, row by row: its depth and how much of it shows. */
function lakeSheet(): Array<readonly [number, number]> {
  const { vertices } = lakeSheets(network);
  return Array.from({ length: 25 }, (_, k) => {
    const at = k * LAKE_FLOATS;
    return [
      vertices[at + 7] ?? Number.NaN,
      vertices[at + 8] ?? Number.NaN,
    ] as const;
  });
}

describe('lake sheets', () => {
  it('lays a sheet on the lake cell and on each cell of its rim', () => {
    const { vertices, indices } = lakeSheets(network);
    assert.equal(vertices.length, 9 * 25 * LAKE_FLOATS);
    assert.equal(indices.length, 9 * 16 * 6);
  });

  it('is as deep as the ground in the middle and shallows into the rim', () => {
    const sheet = lakeSheet();
    assert.deepEqual(sheet[12], [20, 1]);
    // A corner: the lake's centre and three rims' around it, a quarter each.
    assert.deepEqual(sheet[0], [5, 0.75]);
  });

  it('fades out by the rim’s outer edge', () => {
    const { vertices } = lakeSheets(network);
    const shows = Array.from(
      { length: vertices.length / LAKE_FLOATS },
      (_, k) => vertices[k * LAKE_FLOATS + 8] ?? Number.NaN,
    );
    assert.equal(Math.min(...shows), 0);
    assert.ok(shows.every((s) => s >= 0 && s <= 1));
  });
});
