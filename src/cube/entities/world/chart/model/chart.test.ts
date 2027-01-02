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
import {
  type Chart,
  charts,
  isCircleInk,
  LINE_INKS,
  type Platform,
  type Stop,
} from './chart';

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
  platforms.every(({ onward }) => onward.length === 1);

/** Whether a platform is a circle line's. */
const isOnCircle = ({ onward }: Platform): boolean =>
  onward.some(({ inkNumber }) => isCircleInk(inkNumber));

/** Whether the line a map is of is a circle line. */
const isOfCircle = ({ legs }: Chart): boolean =>
  legs.some(({ isOfLine, inkNumber }) => isOfLine && isCircleInk(inkNumber));

/** How many more stations, or crossroads, than ways between them the line a map is of has: one, but on a circle. */
const extraOf = (chart: Chart): number => (isOfCircle(chart) ? 0 : 1);

const CHARTS: readonly Chart[] = STOPS.flatMap(({ platforms }) =>
  platforms.map(({ chart }) => chart),
);

describe('the map at a station', () => {
  it('has its line from end to end, all of it clear of the edges', () => {
    assert.ok(STOPS.length > 100);
    for (const { at, name, platforms } of STOPS) {
      for (const { onward, chart } of platforms) {
        const { from, to, legs, stops } = chart;
        const own = stops.filter(({ isOfLine }) => isOfLine);
        const names = new Set(own.map((stop) => stop.name));
        assert.ok(names.has(name));
        assert.ok(onward.every((way) => names.has(way.name)));
        for (const {
          at: [x, y],
        } of own) {
          assert.ok(x > from[0] && x < to[0] && y > from[1] && y < to[1]);
        }
        // In one piece from the station on, with a crossroads more than stretches but on a circle.
        const ownLegs = legs.filter(({ isOfLine }) => isOfLine);
        const reached = new Set([keyOf(at)]);
        for (let grown = 0; grown < reached.size; ) {
          grown = reached.size;
          for (const leg of ownLegs) {
            const ends = [keyOf(leg.from), keyOf(leg.to)];
            if (!ends.some((end) => reached.has(end))) continue;
            for (const end of ends) reached.add(end);
          }
        }
        assert.equal(reached.size, ownLegs.length + extraOf(chart));
        assert.ok(own.every((stop) => reached.has(keyOf(stop.at))));
      }
    }
  });

  it('has a ride from each station of its line to the next, as long as its way', () => {
    for (const chart of CHARTS) {
      const { rides, legs, stops } = chart;
      const own = stops.filter(({ isOfLine }) => isOfLine);
      assert.equal(rides.length, own.length - extraOf(chart));
      const long = rides.reduce((sum, { minutes }) => sum + minutes, 0);
      assert.equal(long, legs.filter(({ isOfLine }) => isOfLine).length);
      const middles = new Set(
        legs
          .filter(({ isOfLine }) => isOfLine)
          .flatMap(({ from, to }) => [
            keyOf(from),
            keyOf(to),
            keyOf([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]),
          ]),
      );
      const stations = new Set(own.map(({ at }) => keyOf(at)));
      for (const { minutes, halfway } of rides) {
        assert.ok(minutes >= 1 && middles.has(keyOf(halfway)));
        assert.ok(!stations.has(keyOf(halfway)));
      }
    }
  });

  it('shows one line as its own, or the two that meet at a central station', () => {
    for (const { name, platforms } of STOPS) {
      for (const { onward, chart } of platforms) {
        const inks = new Set(
          chart.legs
            .filter(({ isOfLine }) => isOfLine)
            .map(({ inkNumber }) => inkNumber),
        );
        assert.deepEqual(
          inks,
          new Set(onward.map(({ inkNumber }) => inkNumber)),
        );
        assert.ok(inks.size === 1 || name.endsWith(' Central'));
      }
    }
  });

  it('is never taller than wide, nor shows what is off the floor', () => {
    for (const { from, to, legs, stops } of CHARTS) {
      const [wide, tall] = [to[0] - from[0], to[1] - from[1]];
      assert.ok(tall <= wide && wide <= 2 * tall && wide >= 7 && tall >= 5);
      const all = [...stops.map(({ at }) => at), ...legs.map((leg) => leg.to)];
      assert.ok(all.flat().every((on) => on >= 0 && on <= ACROSS));
      assert.equal(new Set(stops.map(({ name }) => name)).size, stops.length);
    }
  });

  it('tells a stretch of line the same at every station that shows it', () => {
    const inks = new Map<string, number>();
    for (const { legs } of CHARTS) {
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
    for (const { platforms } of gates) {
      const inks = platforms.flatMap(({ onward }) =>
        onward.map(({ inkNumber }) => inkNumber),
      );
      assert.equal(new Set(inks).size, 1);
    }
  });

  it('tells where each line ends, either end of which tells of the other', () => {
    const named = new Map(STOPS.map((stop) => [stop.name, stop]));
    for (const { name, platforms } of STOPS) {
      assert.ok(platforms.length > 0 && platforms.length <= 3);
      for (const platform of platforms) {
        const { onward } = platform;
        assert.ok(onward.length === 1 || onward.length === 2);
        if (isOnCircle(platform)) continue;
        for (const [inkNumber, along] of Map.groupBy(
          onward,
          (way) => way.inkNumber,
        )) {
          // Where a line goes one way alone, it ends here.
          const [one = name, other = name] = along.map((way) => way.name);
          for (const [end, back] of [
            [one, other],
            [other, one],
          ] as const) {
            const from = (named.get(end)?.platforms ?? [])
              .flatMap(({ onward: others }) => others)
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
      const ends = platforms
        .filter((platform) => !isOnCircle(platform))
        .flatMap(({ onward }) => onward.map(({ name }) => name));
      assert.ok(ends.every((end) => end.endsWith(' Central')));
    }
  });

  it('tells of a circle line by the next station either way, all round it', () => {
    const next = new Map(
      STOPS.flatMap(({ name, platforms }) =>
        platforms
          .filter((platform) => isOnCircle(platform))
          .map(({ onward, chart }) => [
            name,
            { ways: onward.map((way) => way.name), chart },
          ]),
      ),
    );
    assert.ok(next.size > 20);
    for (const [name, { ways, chart }] of next) {
      const [one, other] = ways;
      assert.ok(one !== undefined && other !== undefined && one !== other);
      assert.ok(
        ways.every((way) => next.get(way)?.ways.includes(name) === true),
      );
      const round = [other, name];
      while (round.at(-1) !== other) {
        const [before, at] = round.slice(-2);
        const on = next.get(at ?? name)?.ways.find((way) => way !== before);
        assert.ok(on !== undefined && round.length <= next.size);
        round.push(on);
      }
      const own = chart.stops.filter(({ isOfLine }) => isOfLine);
      assert.deepEqual(new Set(round), new Set(own.map((stop) => stop.name)));
      assert.equal(round.length, own.length + 1);
      const central = own.filter((stop) => stop.name.endsWith(' Central'));
      assert.equal(central.length, 4);
    }
  });

  it('has a platform go on from its middle out, its two ways on apart', () => {
    for (const { platforms } of STOPS) {
      for (const {
        onward: [{ track = [] } = {}, other],
      } of platforms) {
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
