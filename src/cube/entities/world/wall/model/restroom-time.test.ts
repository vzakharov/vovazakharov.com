import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEEPEST_FLOOR } from '../../floor';
import {
  DAY_HOURS,
  NIGHT,
  type RestroomPace,
  restroomPace,
  restroomTime,
  whenItSays,
} from './restroom-time';

const HOUR_MS = 3_600_000;
const NOW = Date.UTC(2026, 11, 28);

const pacesOn = (n: number, count: number): RestroomPace[] =>
  Array.from({ length: count }, (_, grain) =>
    restroomPace({ n, x: 3n, y: 5n }, grain),
  );

/** Of the deepest floor, where half of them go backwards. */
const paces = pacesOn(DEEPEST_FLOOR, 400);

/** Forty of `paces`, each told every sixth of its own hour through two of its days. */
const told = (
  each: (pace: RestroomPace, epochMs: number, step: number) => void,
): void => {
  for (const pace of paces.slice(0, 40)) {
    const step = HOUR_MS / pace.speedup / 6;
    for (let i = 0; i < 2 * DAY_HOURS * 6; i += 1) {
      each(pace, NOW + i * step, step);
    }
  }
};

describe('restroomPace', () => {
  it('runs from 10 to 32 times too fast, from any hour of the day', () => {
    const rates = paces.map(({ speedup }) => speedup);
    const starts = paces.map(({ stoodAt }) => stoodAt);
    assert.ok(Math.min(...rates) >= 10 && Math.min(...rates) < 10.5);
    assert.ok(Math.max(...rates) <= 10 ** 1.5 && Math.max(...rates) > 30);
    assert.ok(Math.min(...starts) >= 0 && Math.min(...starts) < 1);
    assert.ok(Math.max(...starts) < 24 && Math.max(...starts) > 23);
  });

  it('is the same for the same room, and its own in each', () => {
    assert.deepEqual(pacesOn(9, 40), pacesOn(9, 40));
    assert.equal(
      new Set(paces.map(({ speedup }) => speedup)).size,
      paces.length,
    );
  });

  it('goes backwards the oftener the deeper, from never to every other', () => {
    const shares = [1, 18, 35, 52, DEEPEST_FLOOR].map(
      (n) => pacesOn(n, 4000).filter((pace) => pace.isBackwards).length / 4000,
    );
    for (const [i, share] of shares.entries()) {
      assert.ok(Math.abs(share - i * 0.13) < 0.03, shares.join(', '));
    }
    assert.equal(shares[0], 0);
  });
});

describe('restroomTime', () => {
  it('starts from its hour at the epoch and runs at its rate', () => {
    const pace: RestroomPace = {
      speedup: 12,
      stoodAt: 6,
      isBackwards: false,
    };
    assert.equal(restroomTime(pace, { epochMs: 0 }).oclock, 6);
    assert.equal(restroomTime(pace, { epochMs: HOUR_MS / 2 }).oclock, 12);
    assert.equal(restroomTime(pace, { epochMs: 2 * HOUR_MS }).oclock, 6);
  });

  it('counts down to a night, and through it', () => {
    const pace: RestroomPace = {
      speedup: 10,
      stoodAt: NIGHT.falls - 2,
      isBackwards: false,
    };
    const at = (hours: number) =>
      restroomTime(pace, { epochMs: (hours * HOUR_MS) / 10 });
    assert.deepEqual(at(0), {
      oclock: NIGHT.falls - 2,
      night: 0,
      untilNight: 2,
      throughNight: null,
    });
    assert.deepEqual(at(2), {
      oclock: NIGHT.falls,
      night: 0,
      untilNight: 0,
      throughNight: 0,
    });
    assert.equal(at(6).throughNight, 0.5);
    assert.deepEqual(at(2 + NIGHT.hours), {
      oclock: NIGHT.falls + NIGHT.hours - DAY_HOURS,
      night: 1,
      untilNight: DAY_HOURS - NIGHT.hours,
      throughNight: null,
    });
  });

  it('goes from midnight down where it is backwards, through the same nights', () => {
    const forwards = { speedup: 10, stoodAt: 0, isBackwards: false };
    for (const hours of [0, 1, 6.5, 12, 19, 21, 23.5, 30]) {
      const at = { epochMs: (hours * HOUR_MS) / 10 };
      const { oclock, ...rest } = restroomTime(forwards, at);
      const back = restroomTime({ ...forwards, isBackwards: true }, at);
      assert.deepEqual(
        { ...rest, oclock: (DAY_HOURS - oclock) % DAY_HOURS },
        back,
      );
    }
  });

  it('comes to any hour within a day of its own', () => {
    for (const pace of paces.slice(0, 40)) {
      for (const oclock of [0, 4.25, 12, 23.9]) {
        const epochMs = whenItSays(pace, oclock, { epochMs: NOW });
        const waited = ((epochMs - NOW) / HOUR_MS) * pace.speedup;
        assert.ok(waited >= 0 && waited < DAY_HOURS);
        const off = Math.abs(restroomTime(pace, { epochMs }).oclock - oclock);
        assert.ok(Math.min(off, DAY_HOURS - off) < 1e-6);
      }
    }
  });

  it('is night when, and only when, its hour says so', () => {
    told((pace, epochMs) => {
      const { oclock, untilNight, throughNight } = restroomTime(pace, {
        epochMs,
      });
      assert.ok(oclock >= 0 && oclock < DAY_HOURS);
      const since = (oclock - NIGHT.falls + DAY_HOURS) % DAY_HOURS;
      // A tick on the very stroke may land to either side of it.
      if (Math.min(since, Math.abs(since - NIGHT.hours)) < 1e-6) return;
      assert.equal(throughNight !== null, since < NIGHT.hours);
      assert.equal(untilNight === 0, since < NIGHT.hours);
    });
  });

  it('names one night from the dawn before it to its own', () => {
    told((pace, epochMs, step) => {
      const [now, next] = [epochMs, epochMs + step].map((ms) =>
        restroomTime(pace, { epochMs: ms }),
      );
      assert.ok(now !== undefined && next !== undefined);
      const isDawn = now.throughNight !== null && next.throughNight === null;
      assert.equal(next.night - now.night, isDawn ? 1 : 0);
    });
  });
});
