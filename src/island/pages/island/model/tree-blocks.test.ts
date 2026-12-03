import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pathHash } from '@/dice/shared/roll';

import { type CubeCell, R, unit, type Vec3 } from '@/island/shared/globe';

import {
  blockCentre,
  blocksAround,
  cellsOf,
  formOf,
  INSTANCE_FLOATS,
  octahedral,
  packTrees,
  shapeOf,
  tierOf,
  TREE_SHAPES,
} from './tree-blocks';
import {
  cellKey,
  cellsAround,
  TREE_TIERS,
  type TreeGround,
  treesIn,
} from './tree-placing';

const P: Vec3 = unit([0.9, 0.3, 0.2]);

const flat = (height: number): TreeGround => ({
  seed: 11,
  groundAt: () => height,
  sandAt: () => 0,
  wetAt: () => false,
  wordAt: pathHash('7'),
});

/** Every tree of the first block about `P` that holds any, cell by cell. */
function stand(height: number, tier = 0) {
  for (const block of blocksAround(P, tier)) {
    const cells = cellsOf(block).map((cell) => treesIn(cell, flat(height)));
    if (cells.flat().length > 0) return { block, cells };
  }
  throw new Error('no tree about P');
}

/** The forms the trees of level ground `height` up are drawn in. */
const forms = (height: number) =>
  new Set(
    stand(height)
      .cells.flat()
      .map((tree) => formOf(tree)),
  );

describe('tree blocks', () => {
  it('the blocks about a point hold every placing cell about it, once', () => {
    for (let tier = 0; tier < TREE_TIERS; tier++) {
      const blocks = blocksAround(P, tier);
      const held = blocks.flatMap((block) =>
        cellsOf(block).map((cell) => cellKey(cell)),
      );
      assert.equal(new Set(held).size, held.length);
      for (const cell of cellsAround(P, tier)) {
        assert.ok(held.includes(cellKey(cell)));
      }
      for (const block of blocks) assert.equal(tierOf(block), tier);
    }
  });

  it("a block's centre lies among its cells, at the sea's level", () => {
    const [block] = blocksAround(P, 1);
    assert.ok(block);
    const centre = blockCentre(block);
    assert.ok(Math.abs(Math.hypot(...centre) - R) < 1e-3);
    const about = blocksAround(unit(centre), 1).map((cell) => cellKey(cell));
    assert.ok(about.includes(cellKey(block)));
  });

  it('packs every tree once, each shape together, about the centre', () => {
    const { block, cells } = stand(200);
    const centre = blockCentre(block);
    const { data, ranges } = packTrees(cells, centre, 5, () => [0, 0]);
    const trees = cells.flat().filter((tree) => shapeOf(tree) !== null);
    assert.equal(data.length, trees.length * INSTANCE_FLOATS);
    assert.equal(ranges.length, TREE_SHAPES.length);
    let at = 0;
    for (const [shape, { first, length }] of ranges.entries()) {
      assert.equal(first, at);
      for (let n = first; n < first + length; n++) {
        assert.equal(data[n * INSTANCE_FLOATS + 13], shape);
        assert.equal(data[n * INSTANCE_FLOATS + 12], 5);
        // No further from the block's middle than the block is wide.
        assert.ok(
          Math.hypot(
            data[n * INSTANCE_FLOATS] ?? 0,
            data[n * INSTANCE_FLOATS + 1] ?? 0,
            data[n * INSTANCE_FLOATS + 2] ?? 0,
          ) < 400,
        );
      }
      at += length;
    }
    assert.equal(at, trees.length);
  });

  it('a tree stands as tall as it was rolled, on its own ground', () => {
    const { block, cells } = stand(200);
    const centre = blockCentre(block);
    const { data } = packTrees(cells, centre, 0, () => [0.3, -0.2]);
    const foot = [0, 1, 2].map((k) => (data[k] ?? 0) + (centre[k] ?? 0));
    assert.ok(Math.abs(Math.hypot(...foot) - (R + 200)) < 0.5);
    const tall = Math.hypot(data[4] ?? 0, data[5] ?? 0, data[6] ?? 0);
    assert.ok(cells.flat().some((tree) => Math.abs(tree.tall - tall) < 1e-3));
  });

  it('packs the ground under a tree as a normal leaning down its slope', () => {
    const { block, cells } = stand(200);
    const { data } = packTrees(cells, blockCentre(block), 0, () => [0.3, -0.2]);
    const [u = 0, v = 0] = [data[14], data[15]];
    // Folded back as the shader folds it.
    const z = 1 - Math.abs(u) - Math.abs(v);
    const fold = Math.max(-z, 0);
    const normal = unit([u - Math.sign(u) * fold, v - Math.sign(v) * fold, z]);
    const up = unit([data[4] ?? 0, data[5] ?? 0, data[6] ?? 0]);
    const cosine = normal[0] * up[0] + normal[1] * up[1] + normal[2] * up[2];
    // A slope of 0.3 by 0.2 leans 20°; the tree itself leans a couple more.
    assert.ok(
      Math.abs(Math.acos(cosine) - Math.atan(Math.hypot(0.3, 0.2))) < 0.2,
    );
  });

  it('folds every direction onto the square and back', () => {
    for (const v of [
      [1, 0, 0],
      [0, -1, 0],
      [0.2, 0.3, -0.93],
      [-0.5, 0.5, 0.7],
      [-0.6, -0.1, -0.79],
    ] as const) {
      const [x, y, z] = unit(v);
      const [a, b] = octahedral([x, y, z]);
      const top = 1 - Math.abs(a) - Math.abs(b);
      const fold = Math.max(-top, 0);
      const back = unit([
        a - (a < 0 ? -1 : 1) * fold,
        b - (b < 0 ? -1 : 1) * fold,
        top,
      ]);
      assert.ok(Math.hypot(back[0] - x, back[1] - y, back[2] - z) < 1e-9);
    }
  });

  it('palms stand on the low shore alone', () => {
    assert.ok(forms(1).has('palm'));
    assert.ok(!forms(60).has('palm'));
  });

  it('a block of some other cell is another block', () => {
    const [first, second] = blocksAround(P, 0);
    assert.ok(first && second);
    const other: CubeCell = { ...first, x: first.x + 1 };
    assert.notEqual(cellKey(first), cellKey(other));
    assert.notDeepEqual(blockCentre(first), blockCentre(second));
  });
});
