import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Crossroads,
  gateBy,
  headings,
  TOWN,
  type Town,
  townBy,
  type Towns,
  tracks,
} from '../../line';
import { CHARTED, charts, LINE_INKS, type Stop } from './chart';

/** A floor of four towns by four laid by the dice of `seed`, each gate told alike from both its sides. */
function floorBy(seed: number): Towns {
  const towns = 4;
  const gate = (x: number, y: number, salt: number): number =>
    gateBy(7919 * (x * 31 + y * 17 + salt + seed));
  const laid = new Map<string, Town>();
  return {
    towns,
    townAt: ([x, y]) => {
      const key = `${x}/${y}`;
      const town =
        laid.get(key) ??
        townBy(6271 * (x + towns * y + 101 * seed) + 5, {
          west: gate(x, y, 1),
          east: gate(x + 1, y, 1),
          north: gate(x, y, 2),
          south: gate(x, y + 1, 2),
        });
      laid.set(key, town);
      return town;
    },
  };
}

const wordOf = ([i, j]: Crossroads): number => (i * 7907 + j * 104_729) >>> 0;
const chartsOf = (floor: Towns): ReturnType<typeof charts> =>
  charts(floor, {
    wordOf,
    afterDie: (ownNumber, nth) => wordOf([ownNumber, nth]),
    headingsAt: headings(
      floor,
      tracks({ ...floor, placeOf: (x, y) => [x, y] }),
    ),
  });
const FLOOR = floorBy(0);
const { stopAt, stationsNamed } = chartsOf(FLOOR);

const ACROSS = FLOOR.towns * TOWN;
const CROSSROADS = Array.from(
  { length: (ACROSS + 1) ** 2 },
  (_, nth): Crossroads => [nth % (ACROSS + 1), Math.floor(nth / (ACROSS + 1))],
);
const STOPS: readonly Stop[] = CROSSROADS.flatMap((at) => stopAt(at) ?? []);

const keyOf = (at: Crossroads): string => at.join('/');

const isCounted = ({ name }: Stop): boolean => / (Central|Gate)$/.test(name);
/** A station no line goes on from, as its own boards have it. */
const isEnd = ({ platforms }: Stop): boolean =>
  platforms.every((ways) => ways.length === 1);

describe('the map at a station', () => {
  it('has the station itself in the middle, and none past its edges', () => {
    assert.ok(STOPS.length > 100);
    for (const { at, name, stops } of STOPS) {
      assert.deepEqual(
        stops.filter((one) => keyOf(one.at) === keyOf(at)),
        [{ at, name }],
      );
      for (const one of stops) {
        assert.ok(Math.abs(one.at[0] - at[0]) <= CHARTED.east + 1);
        assert.ok(Math.abs(one.at[1] - at[1]) <= CHARTED.south + 1);
      }
    }
  });

  it('tells a stretch of line the same at every station that shows it', () => {
    const inks = new Map<string, number>();
    for (const { legs } of STOPS) {
      for (const { from, to, inkNumber } of legs) {
        const key = `${keyOf(from)}-${keyOf(to)}`;
        assert.equal(inks.get(key) ?? inkNumber, inkNumber);
        assert.ok(inkNumber >= 0 && inkNumber < LINE_INKS);
        inks.set(key, inkNumber);
      }
    }
  });

  it('goes on past a side of a town in the colour it came in', () => {
    const gates = STOPS.filter(({ name }) => name.endsWith(' Gate'));
    assert.ok(gates.length > 10);
    for (const { at, legs } of gates) {
      const through = legs.filter(({ from, to }) =>
        [from, to].some((end) => keyOf(end) === keyOf(at)),
      );
      assert.ok(new Set(through.map(({ inkNumber }) => inkNumber)).size === 1);
    }
  });

  it('tells where each line ends, either end of which tells of the other', () => {
    const named = new Map(STOPS.map((stop) => [stop.name, stop]));
    for (const { name, platforms } of STOPS) {
      assert.ok(platforms.length > 0 && platforms.length <= 3);
      for (const ways of platforms) {
        assert.ok(ways.length === 1 || ways.length === 2);
        for (const [inkNumber, along] of Map.groupBy(
          ways,
          (way) => way.inkNumber,
        )) {
          // Where a line goes one way alone, it ends here.
          const [one = name, other = name] = along.map((way) => way.name);
          for (const [end, back] of [
            [one, other],
            [other, one],
          ] as const) {
            const from = (named.get(end)?.platforms ?? [])
              .flat()
              .filter((way) => way.inkNumber === inkNumber)
              .map((way) => way.name);
            assert.deepEqual(from, [back]);
          }
        }
      }
    }
  });

  it('ends at a central station each line that goes on past its town', () => {
    const gates = STOPS.filter(
      ({ name, at }) =>
        name.endsWith(' Gate') && at.every((on) => on > 0 && on < ACROSS),
    );
    assert.ok(gates.length > 10);
    for (const { platforms } of gates) {
      const ends = platforms.flat().map(({ name }) => name);
      assert.equal(ends.length, 2);
      assert.ok(ends.every((end) => end.endsWith(' Central')));
    }
  });

  it('has a platform go on from its middle out, its two ways on apart', () => {
    for (const { platforms } of STOPS) {
      for (const [{ track = [] } = {}, other] of platforms) {
        const [from, to] = [track[0], track.at(-1)];
        const beyond = other?.track.at(-1);
        assert.ok(from !== undefined && to !== undefined);
        const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
        assert.ok(long > 3, `only ${long} rooms of platform`);
        if (beyond === undefined) continue;
        const apart = Math.hypot(beyond[0] - to[0], beyond[1] - to[1]);
        assert.ok(apart > long);
      }
    }
  });

  it('has the words of an end where no line goes on, and nowhere else', () => {
    const plain = STOPS.filter((stop) => !isCounted(stop));
    const [ends, others] = [true, false].map(
      (is) =>
        new Set(
          plain
            .filter((stop) => isEnd(stop) === is)
            .map(({ name }) => name.slice(7)),
        ),
    );
    assert.ok(ends !== undefined && ends.size > 5);
    assert.ok(others !== undefined && others.size > 10);
    assert.deepEqual([...ends.intersection(others)], []);
  });

  it('calls a station what it would if every line about it ran elsewhere', () => {
    const other = chartsOf(floorBy(1));
    const both = STOPS.flatMap((stop) => {
      const now = other.stopAt(stop.at);
      return now === null || isCounted(stop) || isCounted(now)
        ? []
        : [[stop, now] as const];
    });
    assert.ok(both.length > 50);
    for (const [stop, now] of both) {
      assert.equal(now.name.slice(0, 7), stop.name.slice(0, 7));
      if (isEnd(stop) === isEnd(now)) assert.equal(now.name, stop.name);
    }
  });

  it('finds every station by its own word, where it is', () => {
    for (const { at, name } of STOPS.filter((_, nth) => nth % 7 === 0)) {
      const own = name.slice(0, 6).toLowerCase();
      const found = [...stationsNamed(own)].flatMap((named) => [...named]);
      assert.ok(found.some((one) => one?.name === name));
      assert.deepEqual(found.find((one) => one?.name === name)?.at, at);
    }
  });

  it('has a central station in every town, once', () => {
    const central = STOPS.filter(({ name }) => name.endsWith(' Central'));
    const towns = central.map(({ at: [i, j] }) =>
      keyOf([Math.floor(i / TOWN), Math.floor(j / TOWN)]),
    );
    assert.equal(central.length, FLOOR.towns ** 2);
    assert.equal(new Set(towns).size, central.length);
  });
});
