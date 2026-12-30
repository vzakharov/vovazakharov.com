import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Drawing,
  type Inked,
  JOTTED_ON,
  MOST_JOTTED,
  strokesSchema,
} from '@/cube/shared/backend-protocol';

import {
  added,
  isOnSheet,
  leaving,
  lifted,
  moved,
  type Pass,
  roomLeft,
  SLOWEST,
  touched,
} from './pen';

const RED: Inked = { kind: 'ballpoint', ink: 0xb0_28_30 };

/** How often a hand's place is told, in ms. */
const EVERY = 8;

/** The passes of a pen whose hand is at `place(ms)`, one for each time it is told, for `lasts` ms. */
function passes(place: (at: number) => Point, lasts: number): Pass[] {
  const all = [touched(RED, { ...place(0), timeStamp: 0 })];
  for (let timeStamp = EVERY; timeStamp <= lasts; timeStamp += EVERY) {
    const last = all.at(-1);
    if (last) all.push(moved(last, { ...place(timeStamp), timeStamp }));
  }
  return all;
}

/** The points such a pen leaves. */
const drawn = (place: (at: number) => Point, lasts: number): number[] => {
  const last = passes(place, lasts).at(-1);
  assert.ok(last);
  return lifted(last).points;
};

/** The lengths from each point of a stroke to the next. */
const stretches = (stroke: readonly number[]): number[] =>
  Array.from({ length: stroke.length / 2 - 1 }, (_, i) => {
    const [x = 0, y = 0, nextX = 0, nextY = 0] = stroke.slice(i * 2, i * 2 + 4);
    return Math.hypot(nextX - x, nextY - y);
  });

const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const across =
  (perMs: number) =>
  (at: number): Point => ({ x: 20 + perMs * at, y: 300 });

const loop = (at: number): Point => ({
  x: 350 + 120 * Math.cos(at / 160),
  y: 500 + 120 * Math.sin(at / 160),
});

const corner = (at: number): Point =>
  at < 24 ? { x: 100 + at * 5, y: 100 } : { x: 220, y: 100 + (at - 24) * 5 };

/** A stroke of `count` points, each a new place. */
const long = (count: number) => ({
  ...RED,
  points: Array.from({ length: count }, (_, i) => [
    (i * 7) % 700,
    i % 1000,
  ]).flat(),
});

const DOT = { ...RED, points: [5, 5] };

describe('a stroke', () => {
  it('has its points farther apart the faster the pen went', () => {
    const slow = mean(stretches(drawn(across(0.1), 1600)));
    const quick = mean(stretches(drawn(across(1), 600)));
    assert.ok(slow >= SLOWEST);
    assert.ok(quick > slow * 5, `${quick} against ${slow}`);
  });

  it('keeps to the way the hand went', () => {
    const stroke = drawn(loop, 1000);
    for (let i = 0; i < stroke.length; i += 2) {
      const [x = 0, y = 0] = stroke.slice(i, i + 2);
      const off = Math.abs(Math.hypot(x - 350, y - 500) - 120);
      assert.ok(off < 4, `${off} off the circle`);
    }
  });

  it('keeps a corner taken between two beats', () => {
    const stroke = drawn(corner, 48);
    assert.equal(stroke.length / 2, 3);
    assert.ok(Math.hypot((stroke[2] ?? 0) - 220, (stroke[3] ?? 0) - 100) < 4);
  });

  it('is one point where the pen only touched, or shook where it stood', () => {
    const touch = touched(RED, { x: 10.4, y: 20.6, timeStamp: 0 });
    assert.deepEqual(lifted(touch), { ...RED, points: [10, 21] });
    const shaken = drawn((at) => ({ x: 200 + ((at / 8) % 2), y: 200 }), 400);
    assert.deepEqual(shaken, [200, 200]);
  });

  it('never moves a point the pen has left', () => {
    const all = passes(loop, 1000);
    const whole = drawn(loop, 1000);
    for (const { points } of all) {
      assert.deepEqual(whole.slice(0, points.length), points);
    }
  });

  it('stays on the sheet, in its whole units', () => {
    const stroke = drawn((at) => ({ x: at * 1.3 - 60, y: 990 + at / 9 }), 700);
    assert.ok(strokesSchema.safeParse([{ ...RED, points: stroke }]).success);
  });
});

describe('the edge of the sheet', () => {
  it('is on it', () => {
    assert.ok(isOnSheet({ x: JOTTED_ON.wide, y: JOTTED_ON.tall }));
    assert.ok(!isOnSheet({ x: JOTTED_ON.wide + 1, y: 0 }));
  });

  it('is where a pen going off it leaves', () => {
    const on = { x: 690, y: 500, timeStamp: 0 };
    assert.deepEqual(leaving(on, { x: 710, y: 520, timeStamp: 10 }), {
      x: 700,
      y: 510,
      timeStamp: 5,
    });
    const offTheTop = leaving(
      { x: 10, y: 10, timeStamp: 0 },
      { x: -10, y: -30, timeStamp: 8 },
    );
    assert.deepEqual(offTheTop, { x: 5, y: 0, timeStamp: 2 });
  });
});

describe('the room on a sheet', () => {
  it('ends with the points a drawing may have', () => {
    const nearly: Drawing = [long(MOST_JOTTED.points - 3)];
    assert.equal(roomLeft(nearly), 3);
    const full = added(nearly, long(10));
    assert.deepEqual(full.at(-1), long(3));
    assert.equal(roomLeft(full), 0);
    assert.equal(added(full, DOT), full);
    assert.ok(strokesSchema.safeParse(full).success);
  });

  it('ends with the strokes a drawing may have', () => {
    const dots = Array.from({ length: MOST_JOTTED.strokes - 1 }, () => DOT);
    assert.ok(roomLeft(dots) > 0);
    const full = added(dots, DOT);
    assert.equal(roomLeft(full), 0);
    assert.equal(added(full, DOT), full);
    assert.ok(strokesSchema.safeParse(full).success);
  });
});
