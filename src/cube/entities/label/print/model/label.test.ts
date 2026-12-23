import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LABEL_LONG } from '@/cube/shared/matchbox-label';

import { areaOf } from '../../shape';
import { labels } from './label';

const of = labels('1');
const MANY = Array.from({ length: 300 }, (_, i) => of(8, BigInt(i), -3n));

describe('labels', () => {
  it('a box has one label, whoever asks and however late', () => {
    const room = [9, -4n, 7n] as const;
    assert.deepEqual(labels('1')(...room), of(...room));
    assert.notDeepEqual(labels('2')(...room), of(...room));
  });

  it('no two of three hundred boxes are painted alike', () => {
    assert.equal(new Set(MANY.map((label) => JSON.stringify(label))).size, 300);
  });

  it('every label has a picture in at least two inks', () => {
    for (const { prints } of MANY)
      assert.ok(new Set(prints.map(({ paint }) => paint)).size >= 2);
  });

  it('nothing is printed past the edges of a label', () => {
    for (const [x, y] of MANY.flatMap(({ prints }) =>
      prints.flatMap(({ patches }) => patches.flat()),
    )) {
      assert.ok(Math.abs(x) <= LABEL_LONG + 1e-9);
      assert.ok(Math.abs(y) <= 1 + 1e-9);
    }
  });

  it('every patch is convex and runs counter-clockwise', () => {
    for (const patch of MANY.flatMap(({ prints }) =>
      prints.flatMap(({ patches }) => patches),
    )) {
      assert.ok(patch.length >= 3);
      for (const [i, spot] of patch.entries()) {
        const [next, after] = [1, 2].map(
          (on) => patch[(i + on) % patch.length],
        );
        assert.ok(next && after);
        assert.ok(areaOf([spot, next, after]) > -1e-9);
      }
    }
  });
});
