import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import { PEN_KINDS } from '@/cube/shared/backend-protocol';

import { PEN_BUILDS, PEN_SHAPES } from './pen-build';

describe('PEN_BUILDS', () => {
  for (const kind of PEN_KINDS) {
    const { barrel, cap, tip } = PEN_BUILDS[kind];

    it(`has every part of a ${kind} go on along it, with no flat end`, () => {
      for (const { cuts } of [...barrel, ...cap, ...tip]) {
        for (const [i, [along]] of cuts.slice(1).entries()) {
          assert.ok(along - (cuts[i]?.[0] ?? along) > 0.001);
        }
      }
    });

    it(`has no opening in a ${kind}, its cap on or off`, () => {
      const [first, last] = [barrel[0]?.cuts[0], barrel.at(-1)?.cuts.at(-1)];
      assert.ok(first && last && first[1] < 0.03);
      if (tip.length === 0) {
        assert.ok(last[1] < 0.03);
        return;
      }
      const { capFrom } = PEN_SHAPES[kind];
      const ends = barrel.flatMap(({ cuts }) => cuts.slice(-1));
      assert.ok(ends.some((end) => isDeepStrictEqual(end, tip[0]?.cuts[0])));
      assert.equal(tip[0]?.cuts[0]?.[0], capFrom);
      assert.ok((tip.at(-1)?.cuts.at(-1)?.[1] ?? 1) < 0.03);
      assert.ok((cap.at(-1)?.cuts.at(-1)?.[1] ?? 1) < 0.03);
    });

    it(`has a cap on a ${kind} just where its shape says, over the whole tip`, () => {
      const { capFrom } = PEN_SHAPES[kind];
      const alongs = (parts: typeof cap) =>
        parts.flatMap(({ cuts }) => cuts.map(([along]) => along));
      assert.equal(cap.length > 0, capFrom !== null);
      assert.equal(tip.length > 0, capFrom !== null);
      if (capFrom === null) return;
      assert.equal(Math.min(...alongs(cap)), capFrom);
      assert.ok(Math.min(...alongs(tip)) >= capFrom);
      assert.ok(Math.max(...alongs(tip)) < 1);
    });
  }
});
