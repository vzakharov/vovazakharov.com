import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maze } from '../../maze';
import { ledTo } from '../../portal/index.test-only';
import { planted } from '../../wall';
import { jumpOdds } from './jump-odds';
import { portalCount, PORTALS } from './portal-counts';

const rolled = maze(planted);

describe('jumpOdds', () => {
  it('is what the portals of a floor do, minute after minute', () => {
    for (const n of [9, 20]) {
      const tries = 3000;
      const led = new Map<number, number>();
      for (let at = 0; at < tries; at += 1) {
        // Spread over the whole floor: its numbers run head by head, band by band.
        const number = (BigInt(at) * portalCount(n)) / BigInt(tries);
        const m = ledTo(rolled, { n, number }, at * PORTALS.periodMs)?.n;
        if (m !== undefined && m !== n) led.set(m, (led.get(m) ?? 0) + 1);
      }
      for (const [m, odds] of jumpOdds(n)) {
        const seen = (led.get(m) ?? 0) / tries;
        assert.ok(
          Math.abs(seen - odds) < 0.04,
          `${n} → ${m}: ${seen}, ${odds}`,
        );
      }
    }
  });
});
