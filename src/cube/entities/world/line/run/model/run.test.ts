import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lengthBetween, type Spot } from '../../grid';
import { LONGEST_TRAIN } from '../../track';
import { riddenBy, riddenTo, type Ride, rideOf } from './ride';
import { bendAt, crossingAt, platformAlong, type Run } from './run';
import { LAID } from './run.test-kit';

const MOVES = { speed: 3.5, pull: 0.2, push: 0.3 } as const;
const RIDES: ReadonlyArray<readonly [Run, Ride]> = LAID.map(([, run]) => [
  run,
  rideOf(run, MOVES),
]);

describe("a line's run", () => {
  it('is one track with no gap in it, its distances those of its points', () => {
    assert.ok(LAID.some(([{ isCircle }]) => isCircle));
    for (const [, { xs, ys, alongs }] of LAID) {
      for (const [nth, along] of alongs.entries()) {
        if (nth === 0) continue;
        const gone = lengthBetween(
          [xs[nth - 1] ?? 0, ys[nth - 1] ?? 0],
          [xs[nth] ?? 0, ys[nth] ?? 0],
        );
        assert.ok(gone > 0 && gone < 1, `${gone} from point to point`);
        assert.ok(Math.abs(along - (alongs[nth - 1] ?? 0) - gone) < 1e-9);
      }
    }
  });

  it('has a stand at every station, and a whole train on the track there', () => {
    for (const [{ halts }, { stands, alongs }] of LAID) {
      assert.equal(stands.length, halts.length);
      const [first, last] = [alongs[0] ?? 0, alongs.at(-1) ?? 0];
      for (const [nth, stand] of stands.entries()) {
        assert.ok(stand > (stands[nth - 1] ?? -Infinity));
        if (first === stands[0]) continue;
        assert.ok(stand - LONGEST_TRAIN / 2 >= first - 1e-9);
        assert.ok(stand + LONGEST_TRAIN / 2 <= last + 1e-9);
      }
    }
  });

  it('has a platform by every stand, which a line told backwards has too', () => {
    for (const [, run] of LAID)
      for (const stand of run.stands) {
        const [from, to] = platformAlong(run, stand) ?? [0, 0];
        assert.ok(from < stand && stand < to, `${run.number} at ${stand}`);
      }
  });

  it('has the trains of two lines stand at one place at a Central', () => {
    const ends = new Map<string, Spot>();
    let shared = 0;
    for (const [{ past, beyond }, run] of LAID) {
      for (const end of [0, -1] as const) {
        const [at, next] = [past.at(end), beyond.at(end)];
        const before = past.at(end === 0 ? 1 : -2);
        if (!next || !at || !before) continue;
        // Two lines cross there, so each pair is known by what it comes from.
        const sides = [before.join('/'), next.join('/')].toSorted();
        const key = [at.join('/'), ...sides].join(' ');
        const stand = crossingAt(run, run.stands.at(end) ?? 0).at;
        const other = ends.get(key);
        if (other !== undefined) {
          assert.ok(lengthBetween(stand, other) < 1e-6);
          shared += 1;
        }
        ends.set(key, stand);
      }
    }
    assert.ok(shared > 5);
  });

  it('goes on round a circle line, whatever distance is asked', () => {
    for (const [{ isCircle }, run] of LAID) {
      if (!isCircle) continue;
      for (const along of [0, 1, run.extent / 3, run.extent - 0.25]) {
        const here = crossingAt(run, along);
        for (const round of [-2, -1, 1]) {
          const there = crossingAt(run, along + round * run.extent);
          assert.ok(lengthBetween(here.at, there.at) < 1e-6);
          assert.ok(lengthBetween(here.way, there.way) < 1e-6);
        }
      }
    }
  });
});

describe("a train's ride", () => {
  it('is held in bends, gathered and lost no harder than it may be, and nothing at a stand', () => {
    let held = 0;
    for (const [run, { alongs, speeds }] of RIDES) {
      for (const [nth, speed] of speeds.entries()) {
        const along = alongs[nth] ?? 0;
        const isLast = nth === speeds.length - 1;
        if (run.stands.includes(along) || isLast) assert.equal(speed, 0);
        else assert.ok(speed > 0 && speed <= MOVES.speed);
        const push = Math.abs(bendAt(run, along)) * speed * speed;
        assert.ok(push <= MOVES.push + 1e-9);
        held += push > MOVES.push - 1e-9 ? 1 : 0;
        if (nth === 0) continue;
        const was = speeds[nth - 1] ?? 0;
        const gone = along - (alongs[nth - 1] ?? 0);
        const pulled = Math.abs(speed * speed - was * was) / (2 * gone);
        assert.ok(pulled <= MOVES.pull + 1e-9);
      }
    }
    assert.ok(held > 100);
  });

  it('tells how long a place takes, and the place again from that', () => {
    for (const [run, ride] of RIDES) {
      const [first, last] = [ride.alongs[0] ?? 0, ride.alongs.at(-1) ?? 0];
      for (let share = 0; share <= 1; share += 0.01) {
        const along = first + (last - first) * share;
        const back = riddenTo(ride, riddenBy(ride, along));
        assert.ok(Math.abs(back.along - along) < 1e-6, `${run.number}`);
      }
    }
  });
});
