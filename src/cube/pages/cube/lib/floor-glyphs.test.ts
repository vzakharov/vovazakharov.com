import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { floorGlyphs } from './floor-glyphs';

describe("a floor's letters on a machine", () => {
  it('the upper floors write in Latin, and the deepest none of it', () => {
    assert.equal(floorGlyphs(1), null);
    assert.equal(floorGlyphs(8), null);
    assert.equal(floorGlyphs(10), null, 'the arcade');
    const deep = floorGlyphs(50) ?? {};
    assert.equal(Object.keys(deep).length, 36);
  });

  it('every stroke is on the net a machine writes on', () => {
    for (const n of [20, 50, 66]) {
      for (const [letter, written] of Object.entries(floorGlyphs(n) ?? {})) {
        assert.match(written, /^[0-4][0-6]([ |][0-4][0-6])*$/, letter);
      }
    }
  });

  it('a letter keeps enough of itself to be told from the rest', () => {
    const written = Object.values(floorGlyphs(50) ?? {});
    assert.ok(new Set(written).size > written.length * 0.9);
  });
});
