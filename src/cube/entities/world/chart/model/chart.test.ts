import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Crossroads,
  gateBy,
  TOWN,
  type Town,
  townBy,
  type Towns,
} from '../../line';
import { CHARTED, charts, LINE_INKS, type Stop } from './chart';

/** A floor of four towns by four, each gate told alike from both its sides. */
const FLOOR: Towns = (() => {
  const towns = 4;
  const gate = (x: number, y: number, salt: number): number =>
    gateBy(7919 * (x * 31 + y * 17 + salt));
  const laid = new Map<string, Town>();
  return {
    towns,
    townAt: ([x, y]) => {
      const key = `${x}/${y}`;
      const town =
        laid.get(key) ??
        townBy(6271 * (x + towns * y) + 5, {
          west: gate(x, y, 1),
          east: gate(x + 1, y, 1),
          north: gate(x, y, 2),
          south: gate(x, y + 1, 2),
        });
      laid.set(key, town);
      return town;
    },
  };
})();

const wordOf = ([i, j]: Crossroads): number => (i * 7907 + j * 104_729) >>> 0;
const { stopAt } = charts(FLOOR, { wordOf });

const ACROSS = FLOOR.towns * TOWN;
const STOPS: readonly Stop[] = Array.from(
  { length: (ACROSS + 1) ** 2 },
  (_, nth): Crossroads => [nth % (ACROSS + 1), Math.floor(nth / (ACROSS + 1))],
).flatMap((at) => stopAt(at) ?? []);

const keyOf = (at: Crossroads): string => at.join('/');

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

  it('has a central station in every town, once', () => {
    const central = STOPS.filter(({ name }) => name.endsWith(' Central'));
    const towns = central.map(({ at: [i, j] }) =>
      keyOf([Math.floor(i / TOWN), Math.floor(j / TOWN)]),
    );
    assert.equal(central.length, FLOOR.towns ** 2);
    assert.equal(new Set(towns).size, central.length);
  });
});
