import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { burningAt, MATCH, matchQuads } from './match';

const at = { tail: [0.5, 0, 0.5], pointing: [0, 1, 0] } as const;
const room = { n: 1, x: 0n, y: 0n };

describe('burningAt', () => {
  it('starts under the head and comes down the stick, never to its tail', () => {
    const heights = [0, 0.25, 0.5, 0.75, 1].map(
      (burnt) => burningAt(at, 1, burnt)[1],
    );
    assert.equal(heights[0], MATCH.long - MATCH.headLong);
    for (const [index, height] of heights.slice(1).entries()) {
      assert.ok(height < (heights[index] ?? 0));
    }
    assert.ok((heights.at(-1) ?? 0) > 0.2 * MATCH.long);
  });

  it('sits where the char meets the whole of the stick', () => {
    const [, foot] = burningAt(at, 1, 0.6);
    const meet = matchQuads(at, 1, room, 0.6).some(({ corners }) =>
      corners.some(([, y]) => Math.abs(y - foot) < 1e-9),
    );
    assert.ok(meet);
  });
});
