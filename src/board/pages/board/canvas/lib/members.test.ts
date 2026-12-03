import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { membersOf } from './members.ts';

const at = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
) => ({
  id,
  rect: { x, y, width, height },
});

describe('membersOf', () => {
  it('carries what lies wholly inside the zone, nested zones included', () => {
    const zone = at('z', 0, 0, 1000, 800);
    const all = [
      zone,
      at('card', 50, 50, 200, 100),
      at('inner', 300, 300, 500, 400),
      at('deep', 320, 320, 100, 100),
    ];
    assert.deepEqual(membersOf(zone, all), ['card', 'inner', 'deep']);
  });

  it('leaves out what only overlaps the zone or lies beside it', () => {
    const zone = at('z', 0, 0, 1000, 800);
    const all = [
      zone,
      at('across', 900, 100, 200, 100),
      at('below', 100, 790, 100, 100),
      at('beside', 1200, 0, 100, 100),
    ];
    assert.deepEqual(membersOf(zone, all), []);
  });

  it('forgives a pixel of rounding at the edge', () => {
    const zone = at('z', 0, 0, 100, 100);
    assert.deepEqual(membersOf(zone, [at('a', -1, 0, 101, 100)]), ['a']);
    assert.deepEqual(membersOf(zone, [at('a', -2, 0, 102, 100)]), []);
  });
});
