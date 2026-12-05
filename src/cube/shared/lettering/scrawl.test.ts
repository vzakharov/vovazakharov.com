import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Polyline } from './polyline';
import { scrawled } from './scrawl';
import { LATIN } from './script';
import { strokes } from './strokes';

const furthest = (a: readonly Polyline[], b: readonly Polyline[]): number =>
  Math.max(
    ...a.flatMap((line, l) =>
      line.map(([x, y], p) => {
        const [bx = x, by = y] = b[l]?.[p] ?? [];
        return Math.hypot(x - bx, y - by);
      }),
    ),
  );

describe('scrawled', () => {
  const set = strokes('BACK IN 3:42', LATIN);

  it('moves the strokes, but never far off the letters', () => {
    const shaken = scrawled(set, 7);
    const moved = furthest(set, shaken);
    assert.ok(moved > 0.001 && moved < 0.5, `moved ${String(moved)} em`);
  });

  it('is the same for one hand every time, and another for another hand', () => {
    assert.deepEqual(scrawled(set, 7), scrawled(set, 7));
    assert.ok(furthest(scrawled(set, 7), scrawled(set, 8)) > 0.001);
  });

  it('leaves the letters a changed one does not reach as they were', () => {
    const [before, after] = ['BACK IN 3:42', 'BACK IN 3:41'].map((text) =>
      scrawled(strokes(text, LATIN), 7),
    );
    assert.ok(before && after);
    const head = strokes('BACK IN 3:4', LATIN).length;
    assert.deepEqual(before.slice(0, head), after.slice(0, head));
  });

  it('moves neighbouring points together, so a stroke wavers rather than frays', () => {
    const line: Polyline = Array.from({ length: 101 }, (_, i) => [
      i / 100,
      0.5,
    ]);
    const [shaken] = scrawled([line], 3);
    assert.ok(shaken);
    const steps = shaken.slice(1).map(([x, y], i) => {
      const [px = x, py = y] = shaken[i] ?? [];
      return Math.hypot(x - px, y - py);
    });
    assert.ok(Math.max(...steps) < 0.03, `${String(Math.max(...steps))}`);
  });
});
