import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bakeBelts, BELT_LAYERS, TEMPERATE } from './climate-belts';
import { linearOf } from './land-colour';

const ROWS = 2;
const COLUMNS = 4;
const CELLS = ROWS * COLUMNS;

/** A world whose every cell has `air` at the solstices, °C, and `rain` mm a year. */
const uniform = (june: number, december: number, rain: number) => ({
  rows: ROWS,
  columns: COLUMNS,
  values: Float32Array.from({ length: CELLS * 4 }, (_, n) => {
    const channel = n % 4;
    if (channel === 0) return june;
    return channel === 1 ? december : rain;
  }),
});

/** Cell 0's four floats in `layer`. */
const cell = (texels: Float32Array, layer: number) => [
  ...texels.subarray(4 * CELLS * layer, 4 * CELLS * layer + 4),
];

const near = (actual: readonly number[], expected: readonly number[]) => {
  assert.equal(actual.length, expected.length);
  for (const [index, value] of actual.entries())
    assert.ok(
      Math.abs(value - (expected[index] ?? Number.NaN)) < 1e-4,
      `${String(actual)} is not ${String(expected)}`,
    );
};

describe('bakeBelts', () => {
  it('lays every layer out on the table’s own grid', () => {
    const belts = bakeBelts(uniform(20, 5, 2000));
    assert.equal(belts.rows, ROWS);
    assert.equal(belts.columns, COLUMNS);
    assert.equal(belts.texels.length, CELLS * 4 * BELT_LAYERS);
  });

  it('leaves a wet temperate world the land’s own look, its lines its own', () => {
    const { texels } = bakeBelts(uniform(20, 5, 2000));
    near(cell(texels, 0), [0, 0, 0, 1]);
    near(cell(texels, 1), [0, 0, 0, 1]);
    const [tree, snow, closes, dry] = cell(texels, 2);
    near([closes ?? 1, dry ?? 1], [0, 0]);
    assert.ok(tree !== undefined && tree > 0.5 && tree < 1);
    assert.ok(snow !== undefined && snow > 0.5 && snow < 1);
  });

  it('gives a hot dry world the desert’s ground and no forest', () => {
    const { texels } = bakeBelts(uniform(35, 20, 20));
    near(cell(texels, 0), [...linearOf(0xc8_9a_48), 0]);
    assert.equal(cell(texels, 1)[3], 0);
    assert.equal(cell(texels, 2)[3], 1);
  });

  it('gives a world that never thaws snow from the sea up', () => {
    const [tree, snow] = cell(bakeBelts(uniform(-10, -40, 200)).texels, 2);
    assert.equal(tree, 0);
    assert.equal(snow, 0);
  });
});

describe('TEMPERATE', () => {
  it('is what a temperate cell at the temperate lines bakes to', () => {
    near([...TEMPERATE.texels], [0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0]);
    assert.equal(
      TEMPERATE.texels.length,
      TEMPERATE.rows * TEMPERATE.columns * 4 * BELT_LAYERS,
    );
  });
});
