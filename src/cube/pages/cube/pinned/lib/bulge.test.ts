import assert from 'node:assert/strict';
import test from 'node:test';

import { JOTTED_ON } from '@/cube/shared/backend-protocol';
import { SHEET_TACK } from '@/cube/entities/world';

import { bulgeAt } from './bulge';
import { HOUR_MS, instantsOf, SHEET, TRUE } from './nights.test-kit';

/** Points all over a sheet, in its widths. */
const PLACES = Array.from({ length: 9 * 13 }, (_, nth) => ({
  x: (nth % 9) / 8,
  y: (Math.floor(nth / 9) / 12) * (JOTTED_ON.tall / JOTTED_ON.wide),
}));

/** How far each of `PLACES` is off the wall. */
const offAt = (epochMs: number): number[] => {
  const relief = bulgeAt(SHEET, TRUE, { epochMs });
  return PLACES.map(({ x, y }) => (relief === null ? 0 : relief(x, y)));
};

await test('a sheet hangs flat by day', () => {
  for (const oclock of [5, 12, 17])
    assert.equal(bulgeAt(SHEET, TRUE, { epochMs: oclock * HOUR_MS }), null);
});

await test('it bulges a bit, off the wall alone, and never at its pin', () => {
  let most = 0;
  for (const epochMs of instantsOf(25, 100).flat()) {
    const off = offAt(epochMs);
    assert.ok(Math.min(...off) >= 0);
    most = Math.max(most, ...off);
    const atPin = bulgeAt(SHEET, TRUE, { epochMs })?.(0.5, SHEET_TACK.down);
    assert.equal(atPin ?? 0, 0);
  }
  assert.ok(most > 0.1 && most < 0.3, String(most));
});

await test('it never jumps from one frame to the next', () => {
  for (const instants of instantsOf(6, 1000 / 60)) {
    const frames = instants.map((epochMs) => offAt(epochMs));
    for (const [nth, off] of frames.slice(1).entries()) {
      const before = frames[nth] ?? [];
      const moves = off.map((far, at) => Math.abs(far - (before[at] ?? 0)));
      assert.ok(Math.max(...moves) < 0.07, String(Math.max(...moves)));
    }
  }
});
