import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { spansOf, timesLine } from './pass-timer';

const STAGES = ['scene', 'mirrors', 'resolve', 'glow', 'lens'] as const;

describe('timesLine', () => {
  it('names every stage in frame order', () => {
    assert.equal(
      timesLine(
        STAGES,
        new Map([
          ['lens', 1.25],
          ['scene', 4],
          ['mirrors', 2.5],
          ['resolve', 0.75],
          ['glow', 0.5],
        ]),
      ),
      'GPU ms: scene 4.00 · mirrors 2.50 · resolve 0.75 · glow 0.50 · lens 1.25',
    );
  });
});

describe('spansOf', () => {
  it('reads each stage between its stamps, in milliseconds', () => {
    const stamps = BigInt64Array.from([
      1_000_000n,
      5_000_000n,
      7_500_000n,
      8_250_000n,
      8_750_000n,
      10_000_000n,
    ]);
    assert.deepEqual(
      spansOf(STAGES, stamps, []),
      new Map([
        ['scene', 4],
        ['mirrors', 2.5],
        ['resolve', 0.75],
        ['glow', 0.5],
        ['lens', 1.25],
      ]),
    );
  });

  it('reads the stage after a skipped one from the last stamp written', () => {
    const stamps = BigInt64Array.from([
      1_000_000n,
      5_000_000n,
      7_500_000n,
      999_000_000n,
      8_000_000n,
      9_250_000n,
    ]);
    assert.deepEqual(
      spansOf(STAGES, stamps, ['resolve']),
      new Map([
        ['scene', 4],
        ['mirrors', 2.5],
        ['resolve', 0],
        ['glow', 0.5],
        ['lens', 1.25],
      ]),
    );
  });

  it('reads a stamp that ran backwards as no time', () => {
    const stamps = BigInt64Array.from([5n, 1n, 1n, 1n, 1n, 1n]);
    assert.equal(spansOf(STAGES, stamps, []).get('scene'), 0);
  });
});
