import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Run } from '../../run';
import { LAID, wordBy } from '../../run/index.test-only';
import {
  besideAt,
  doorsOpen,
  END_STAY,
  type SideDice,
  type Timetable,
  timetableOf,
  type TrainAt,
  type Trains,
  trainsAt,
} from './timetable';

const MOVES = { speed: 3, pull: 0.2, push: 0.3 } as const;
const share = (...path: readonly number[]): number => wordBy(...path) / 2 ** 32;

const sideOf: SideDice = (line, end, nth) =>
  share(line, 3, end, nth) < 0.5 ? 1 : -1;
const tableOf = (run: Run): Timetable =>
  timetableOf(run, MOVES, [share(run.number, 1), share(run.number, 2)]);
const atOf = (trains: Trains, seconds: number): readonly [TrainAt, TrainAt] =>
  trainsAt(trains, sideOf, seconds * 1000);

const TABLES = LAID.map(([whole, run]) => ({ whole, table: tableOf(run) }));

/** The line that ends where one goes on past its end, and which of its own ends that is. */
function besideBy(
  { past, beyond, number }: (typeof TABLES)[number]['whole'],
  end: 0 | 1,
): Trains['beside'][0] {
  if (beyond[end] === null) return null;
  const at = (end === 0 ? past[0] : past.at(-1))?.join('/');
  // The other line there is the one with a border to where this one goes on.
  const on = beyond[end].join('/');
  for (const { whole, table } of TABLES) {
    if (whole.number === number) continue;
    const [first, last] = [whole.past.slice(0, 2), whole.past.slice(-2)];
    if (first[0]?.join('/') === at && first[1]?.join('/') === on)
      return { table, end: 0 };
    if (last[1]?.join('/') === at && last[0]?.join('/') === on)
      return { table, end: 1 };
  }
  throw new Error('No line past a Central');
}

const ALL: readonly Trains[] = TABLES.map(({ whole, table }) => ({
  table,
  beside: [besideBy(whole, 0), besideBy(whole, 1)],
}));

const BEGUN = 1_800_000_000;
/** Moments of a line's whole round, a second or so apart. */
function* momentsOf({ table }: Trains, apart: number): Generator<number> {
  for (let at = 0; at < 2 * table.eachWay; at += apart) yield BEGUN + at;
}

describe("a line's trains", () => {
  it('go nowhere but along it, no faster than they say, and come round to where they were', () => {
    const apart = 0.5;
    for (const trains of ALL) {
      const { table } = trains;
      const long = table.isCircle
        ? (table.ride.alongs.at(-1) ?? 0) - (table.ride.alongs[0] ?? 0)
        : Infinity;
      let before: readonly TrainAt[] | null = null;
      for (const seconds of momentsOf(trains, apart)) {
        const now = atOf(trains, seconds);
        for (const [nth, train] of now.entries()) {
          const was = before?.[nth];
          if (was === undefined) continue;
          const gone = Math.abs(train.along - was.along);
          const most = Math.max(train.speed, was.speed) + MOVES.pull * apart;
          assert.ok(
            Math.min(gone, Math.abs(long - gone)) <= most * apart + 1e-6,
          );
        }
        before = now;
      }
      const period = 2 * table.eachWay;
      const [one, other] = [BEGUN + 77, BEGUN + 77 + period].map((seconds) =>
        atOf(trains, seconds).map(({ along }) => along),
      );
      for (const [nth, along] of (one ?? []).entries())
        assert.ok(Math.abs(along - (other?.[nth] ?? 0)) < 1e-3);
    }
  });

  it('are one each way, each on the right-hand track but at an end', () => {
    for (const trains of ALL) {
      const { table } = trains;
      for (const seconds of momentsOf(trains, 7)) {
        const [one, other] = atOf(trains, seconds);
        if (one.stand === null && other.stand === null)
          assert.equal(one.heading, -other.heading);
        for (const train of [one, other]) {
          const off = besideAt(table, train, train.along);
          assert.ok(Math.abs(off) <= 1);
          const [first, last] = [table.stands[0], table.stands.at(-1)];
          const isByEnd = [first, last].some(
            (end) => Math.abs(train.along - (end ?? 0)) < 16,
          );
          if (table.isCircle || !isByEnd) assert.equal(off, train.heading);
        }
      }
    }
  });

  it('open their doors at every station, and nowhere else', () => {
    for (const trains of ALL) {
      const opened = [new Set<number>(), new Set<number>()];
      for (const seconds of momentsOf(trains, 3)) {
        for (const [nth, train] of atOf(trains, seconds).entries()) {
          if (doorsOpen(train) === 0) continue;
          assert.ok(train.stand !== null && train.speed === 0);
          const { stop } = train.stand;
          assert.ok(
            Math.abs(train.along - (trains.table.stands[stop] ?? 0)) < 1e-6 ||
              trains.table.isCircle,
          );
          opened[nth]?.add(stop);
        }
      }
      for (const stops of opened)
        assert.equal(stops.size, trains.table.stands.length);
    }
  });

  it('come to both platforms of an end, whichever it is', () => {
    for (const trains of ALL) {
      if (trains.table.isCircle) continue;
      const sides = new Set<string>();
      for (let nth = 0; nth < 60; nth += 1) {
        const seconds =
          trains.table.began[0] + (1000 + nth) * trains.table.eachWay + 5;
        for (const { stand, sides: of } of atOf(trains, seconds)) {
          assert.ok(stand !== null);
          sides.add(
            `${stand.stop === 0 ? 0 : 1}/${of[stand.stop === 0 ? 0 : 1]}`,
          );
        }
      }
      assert.equal(sides.size, 4);
    }
  });
});

describe('two lines at a Central', () => {
  it('never have both their trains at one platform', () => {
    let [together, pairs] = [0, 0];
    /** The trains of a line that come to an end of it, by when and to which track. */
    const comingTo = (trains: Trains, end: 0 | 1, count: number) =>
      Array.from({ length: count }, (_, nth) => {
        const { began, eachWay, stands } = trains.table;
        const arrivesAt = began[0] + nth * eachWay;
        const stop = end === 0 ? 0 : stands.length - 1;
        const train = atOf(trains, arrivesAt + 1).find(
          ({ stand }) => stand?.stop === stop,
        );
        assert.ok(train !== undefined);
        return { arrivesAt, side: train.sides[end] };
      });
    for (const trains of ALL) {
      for (const end of [0, 1] as const) {
        const other = trains.beside[end];
        if (other === null || other.table.number < trains.table.number)
          continue;
        const beside = ALL.find(({ table }) => table === other.table);
        assert.ok(beside !== undefined);
        pairs += 1;
        const ours = comingTo(trains, end, 400);
        const theirs = comingTo(beside, other.end, 400);
        for (const { arrivesAt, side } of ours) {
          for (const their of theirs) {
            if (Math.abs(their.arrivesAt - arrivesAt) > END_STAY + 30) continue;
            together += 1;
            const isOne =
              (other.end === end ? -their.side : their.side) === side;
            assert.ok(!isOne, 'two trains at one platform');
          }
        }
      }
    }
    assert.ok(pairs > 5 && together > 200, `${pairs} pairs, ${together} times`);
  });
});
