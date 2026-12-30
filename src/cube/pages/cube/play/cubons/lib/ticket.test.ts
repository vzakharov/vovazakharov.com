import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { type Inked, STROKES } from '@/cube/shared/backend-protocol';
import { sheetKey } from '@/cube/entities/world';
import { pensOf } from '@/cube/features/cubons';

import { cubonFace, cubonPaper } from './cubon-face';

const CUBONS = Array.from({ length: 60 }, (_, nth) => `run-${String(nth)}`);

const lineOf = ({ kind, ink }: Inked): string => `${kind}/${String(ink)}`;

describe('the face of a cubon', () => {
  it('is a drawing a sheet has room for, off none of its edges', () => {
    for (const cubon of CUBONS) {
      const face = cubonFace(cubon);
      assert.deepEqual(STROKES.parse(face), face);
      const inside = face.every(({ points }) =>
        points.every((at, i) => at > 0 && at < (i % 2 === 0 ? 700 : 1000)),
      );
      assert.ok(inside, cubon);
    }
  });

  it('shows every pen the cubon brings, and no other', () => {
    for (const cubon of CUBONS) {
      const used = new Set(cubonFace(cubon).map((stroke) => lineOf(stroke)));
      const brought = pensOf(cubon).map((pen) => lineOf(pen));
      assert.deepEqual([...used].toSorted(), brought.toSorted());
    }
  });

  it('is no other cubon’s, nor is its paper', () => {
    const faces = CUBONS.map((cubon) => JSON.stringify(cubonFace(cubon)));
    assert.equal(new Set(faces).size, CUBONS.length);
    const papers = CUBONS.map((cubon) => sheetKey(cubonPaper(cubon)));
    assert.equal(new Set(papers).size, CUBONS.length);
    // The beats of the world count up from nothing.
    assert.ok(CUBONS.every((cubon) => cubonPaper(cubon).beat < 0));
  });
});
