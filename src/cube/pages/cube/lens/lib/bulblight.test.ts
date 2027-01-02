import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SeenAt } from '@/nature/shared/lib/seen';

import { BULBS_MOST, bulbsAlight, type TunnelLight } from './bulblight';
import { viewProjection } from './camera';

/** An eye looking east from the middle of its room, `seconds` into an hour. */
const looking = (seconds: number, yaw = 0): SeenAt => {
  const eye = [0.5, 0.3, 0.5] as const;
  return {
    eye,
    viewProjection: viewProjection({ yaw, elevation: 0 }, eye, 1.5, 1),
    seconds,
    hour: 517_000,
  };
};

const bulb = (away: number, word = 7): TunnelLight => ({
  light: [0.5 + away, 0.4, 0.5, 1],
  word,
});

/** What share of a minute the bulb `away` rooms ahead burns in full, and what share it gives no light in. */
function minuteOf(away: number): { full: number; dark: number } {
  const levels = Array.from({ length: 6000 }, (_, nth) => {
    const [lit] = bulbsAlight([bulb(away)], looking(nth / 100));
    return lit?.[3] ?? 0;
  });
  const share = (is: number): number =>
    levels.filter((level) => level === is).length / levels.length;
  return { full: share(1), dark: share(0) };
}

describe('the bulbs of a tunnel', () => {
  it('burn near by, fail far off, and past that never catch', () => {
    const ways = [2, 11, 12.5, 14, 15.5, 18].map((away) => minuteOf(away));
    const [near, dips, falters, tries, sparks, beyond] = ways;
    assert.deepEqual(near, { full: 1, dark: 0 });
    assert.deepEqual(beyond, { full: 0, dark: 1 });
    assert.ok(dips && falters && tries && sparks);
    assert.ok(dips.full < 1 && falters.full < dips.full);
    assert.ok(tries.dark < sparks.dark && sparks.dark < 1);
    assert.equal(tries.full, 0);
  });

  it('light a frame nearest first, no more of them than there is place for', () => {
    const many = Array.from({ length: 40 }, (_, nth) => bulb(8 - nth / 5, nth));
    const lit = bulbsAlight(many, looking(0));
    assert.ok(lit.length > BULBS_MOST / 2 && lit.length <= BULBS_MOST);
    const offs = lit.map(([x]) => x);
    assert.deepEqual(
      offs,
      offs.toSorted((a, b) => a - b),
    );
  });

  it('give way, behind the eye, to those ahead of it', () => {
    const ahead = bulb(8);
    assert.equal(bulbsAlight([ahead], looking(0)).length, 1);
    const behind = [0, 20, 40].flatMap((seconds) =>
      bulbsAlight([bulb(9)], looking(seconds, Math.PI)),
    );
    assert.deepEqual(behind, []);
  });

  it('leave a station its own lamps, which only dim', () => {
    const levels = [3, 11, 13, 16].map((away) => {
      const mouth = { light: [0.5 + away, 0.4, 0.5, -1], word: 0 } as const;
      return bulbsAlight([mouth], looking(0))[0]?.[3] ?? 0;
    });
    assert.equal(levels[0], -1);
    assert.deepEqual(
      levels,
      levels.toSorted((a, b) => a - b),
    );
  });
});
