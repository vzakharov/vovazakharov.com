import assert from 'node:assert/strict';
import test from 'node:test';

import { lampsLeft } from './lamps';
import { HOUR_MS, instantsOf, SHEET, TRUE } from './nights.test-kit';

const leftAt = (epochMs: number): number => lampsLeft(SHEET, TRUE, { epochMs });

await test('the lamps are steady by day', () => {
  for (const oclock of [5, 12, 17]) assert.equal(leftAt(oclock * HOUR_MS), 1);
});

await test('they all but go out in most cries', () => {
  const darkest = instantsOf(60, 40).map((instants) =>
    Math.min(...instants.map((epochMs) => leftAt(epochMs))),
  );
  assert.ok(Math.min(...darkest) > 0);
  const out = darkest.filter((left) => left < 0.3);
  assert.ok(out.length > 0.5 * darkest.length, String(out.length));
});

await test('no second has more than three flashes in it', () => {
  // Ten minutes of the night, and a tenth of the light at once for a flash.
  let last = 1;
  const flashes = Array.from({ length: 60_000 }, (_, nth) => nth * 10).filter(
    (since) => {
      const left = leftAt(20 * HOUR_MS + since);
      const isFlash = last - left > 0.1;
      last = left;
      return isFlash;
    },
  );
  assert.ok(flashes.length > 40, String(flashes.length));
  for (const [nth, at] of flashes.entries())
    assert.ok((flashes[nth + 3] ?? Infinity) - at >= 1000, String(at));
});
