import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  climbBand,
  headCount,
  headOf,
  jumpWeight,
  memberCount,
  membersOf,
  portalCount,
  PORTALS,
} from './portal-counts';

const { first, last } = PORTALS;

const floors = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

const shareOf = (n: number): number =>
  Number(headCount(n)) / Number(portalCount(n));

describe('a floor’s portal counts', () => {
  it('none above the first floor or below the last', () => {
    for (const n of [1, first - 1, last + 1]) {
      assert.equal(portalCount(n), 0n);
      assert.equal(headCount(n), 0n);
    }
  });

  it('one portal per 480 rooms, the first floor’s two included', () => {
    assert.deepEqual(
      floors(first, 10).map((n) => portalCount(n)),
      [2n, 9n, 34n, 137n, 546n],
    );
  });

  it('the first floor is all heads, the last all members, and every other holds both', () => {
    assert.equal(headCount(first), portalCount(first));
    assert.equal(memberCount(first), 0n);
    assert.equal(headCount(last), 0n);
    assert.equal(memberCount(last), portalCount(last));
    for (const n of floors(first + 1, last - 1)) {
      assert.ok(headCount(n) >= 1n && memberCount(n) >= 1n, `floor ${n}`);
    }
  });

  // The figures of the model's `network(f, { P: 7, land: 0, minHub: true })`.
  it('holds the model’s heads: one on floor 7, then 5, 29, 144', () => {
    assert.deepEqual(
      floors(7, 10).map((n) => headCount(n)),
      [1n, 5n, 29n, 144n],
    );
  });

  it('about half are heads mid-cube, and the floors above the bottom are nearly all members', () => {
    assert.ok(Math.abs(shareOf(30) - 0.49) < 0.01, `floor 30: ${shareOf(30)}`);
    assert.ok(Math.abs(shareOf(64) - 0.08) < 0.005, `floor 64: ${shareOf(64)}`);
    assert.ok(
      Math.abs(shareOf(65) - 0.0089) < 0.0005,
      `floor 65: ${shareOf(65)}`,
    );
  });
});

/** A jump of `d` floors' chance among every jump the building has room for. */
function share(d: number): number {
  let total = 0n;
  for (let k = 1; k <= last - first; k += 1) total += jumpWeight(k);
  return Number(jumpWeight(d)) / Number(total);
}

const ratio = (a: number, b: number): number =>
  Number(jumpWeight(a)) / Number(jumpWeight(b));

describe('the law of a jump', () => {
  it('peaks at multiples of 7, each further one four times rarer', () => {
    assert.ok(Math.abs(share(7) - 0.2892) < 1e-4);
    assert.ok(Math.abs(share(14) - 0.0733) < 1e-4);
    assert.ok(Math.abs(share(1) - 0.0022) < 1e-4);
  });

  it('weighs a floor off the peak 2.25 times less, either side', () => {
    assert.ok(Math.abs(ratio(7, 6) - 2.25) < 0.01);
    assert.ok(Math.abs(ratio(7, 8) - 2.25) < 0.01);
  });

  it('is nothing outside the building', () => {
    assert.equal(jumpWeight(0), 0n);
    assert.equal(jumpWeight(last - first + 1), 0n);
  });
});

describe('member bands', () => {
  it('add up to every floor’s members, a band per floor above', () => {
    for (const n of floors(first + 1, last)) {
      let total = 0n;
      for (let d = 1; d <= n - first; d += 1) total += climbBand(n, d);
      assert.equal(total, memberCount(n), `floor ${n}`);
      assert.equal(climbBand(n, n - first + 1), 0n);
    }
  });

  it('follow the law: the bottom’s climb of 7 takes its share of the bottom’s members', () => {
    const climb = Number(climbBand(last, 7)) / Number(memberCount(last));
    assert.ok(Math.abs(climb - share(7)) < 1e-3, `${climb}`);
  });
});

describe('heads and their members', () => {
  it('every head has a member on some floor below it', () => {
    for (const m of floors(first, last - 1)) {
      // The floor's last head has the highest number, so the fewest members.
      const head = { n: m, number: headCount(m) - 1n };
      const landings = floors(m + 1, last).filter(
        (n) => membersOf(head, n).count > 0n,
      );
      assert.ok(landings.length > 0, `the last head of floor ${m}`);
    }
  });

  it('a head’s run of members on a floor is exactly the members leading to it', () => {
    for (const n of floors(first + 1, 10)) {
      const runs = new Map<string, bigint[]>();
      for (let member = 0n; member < memberCount(n); member += 1n) {
        const { n: m, number } = headOf(n, member);
        assert.ok(number < headCount(m), `floor ${n}, member ${member}`);
        const key = `${m}/${number}`;
        runs.set(key, [...(runs.get(key) ?? []), member]);
      }
      for (const m of floors(first, n - 1)) {
        for (let number = 0n; number < headCount(m); number += 1n) {
          const { first: start, step, count } = membersOf({ n: m, number }, n);
          const run = Array.from(
            { length: Number(count) },
            (_, i) => start + BigInt(i) * step,
          );
          assert.deepEqual(
            run,
            runs.get(`${m}/${number}`) ?? [],
            `${m}/${number}`,
          );
        }
      }
    }
  });

  it('no member past a floor’s last', () => {
    assert.throws(() => headOf(9, memberCount(9)), RangeError);
  });
});
