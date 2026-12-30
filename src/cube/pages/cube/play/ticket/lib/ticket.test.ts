import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bounds } from '@/cube/shared/lettering';
import { sheetKey } from '@/cube/entities/world';

import {
  cubonPaper,
  lettersOn,
  numberOn,
  TICKET_TALL,
  TICKET_WIDE,
  TORN_AT,
} from './ticket';

const CUBONS = Array.from({ length: 60 }, (_, nth) => `run-${String(nth)}`);

describe('the ticket a cubon is', () => {
  it('has a number of five digits, and hardly ever that of another', () => {
    const numbers = CUBONS.map((cubon) => numberOn(cubon));
    assert.ok(numbers.every((number) => /^\d{5}$/.test(number)));
    assert.ok(new Set(numbers).size > CUBONS.length - 3);
    assert.deepEqual(
      CUBONS.map((cubon) => numberOn(cubon)),
      numbers,
    );
  });

  it('has its terms between the lines it is torn along, and its number past each', () => {
    const [first, name, last, left, right] = lettersOn('40817').map(
      ([lines, nib]) => {
        const [west, south, east, north] = bounds(lines);
        const half = nib / 2;
        return [west - half, south - half, east + half, north + half] as const;
      },
    );
    assert.ok(first && name && last && left && right);
    for (const [west, , east] of [first, name, last]) {
      assert.ok(west > TORN_AT && east < TICKET_WIDE - TORN_AT);
      assert.ok(Math.abs(west + east - TICKET_WIDE) < 1e-6);
    }
    assert.ok(first[1] > name[3] && name[1] > last[3] && last[1] > 0);
    assert.ok(first[3] < TICKET_TALL);
    assert.ok(left[0] > 0 && left[2] < TORN_AT);
    assert.ok(right[0] > TICKET_WIDE - TORN_AT && right[2] < TICKET_WIDE);
  });

  it('is on paper that no other is on, nor any sheet of the world', () => {
    const papers = CUBONS.map((cubon) => sheetKey(cubonPaper(cubon)));
    assert.equal(new Set(papers).size, CUBONS.length);
    // The beats of the world count up from nothing.
    assert.ok(CUBONS.every((cubon) => cubonPaper(cubon).beat < 0));
  });
});
