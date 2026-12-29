import assert from 'node:assert/strict';
import test from 'node:test';

import { clockAt } from './clock';
import { flashAt } from './flashes';

/** Ten minutes about the turn of an hour, a hundred instants a second. */
const FROM = 517_000 * 3_600_000 - 300_000;
const TICKS = Array.from({ length: 60_000 }, (_, nth) => FROM + nth * 10);

await test('no second has more than three flashes in it, the turn of an hour included', () => {
  let was: number | undefined;
  const begun = TICKS.filter((epochMs) => {
    const nth = flashAt(clockAt(epochMs))?.nth;
    const begins = nth !== undefined && nth !== was;
    was = nth;
    return begins;
  });
  assert.ok(begun.length > 1100, String(begun.length));
  for (const [nth, at] of begun.entries())
    assert.ok((begun[nth + 3] ?? Infinity) - at >= 1000, String(at));
});

await test('a shader can tell a flash from none', () => {
  for (const epochMs of TICKS) {
    const flash = flashAt(clockAt(epochMs));
    if (flash !== null) assert.ok(Math.fround(flash.rolled) > 0);
  }
});
