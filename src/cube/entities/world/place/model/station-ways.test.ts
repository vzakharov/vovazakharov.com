import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Platform, Stop, Way } from '../../chart';
import type { Room, WallMounted } from '../../room';
import { nearestPlatform, type WayOn, waysOn } from './station-ways';

/** A way on along a row of spots two rooms apart, `by` a room at a time. */
const way = (
  name: string,
  inkNumber: number,
  [x, y]: readonly [number, number],
  by: readonly [number, number],
): Way => ({
  name,
  inkNumber,
  track: [0, 2, 4, 6].map((on) => [x + by[0] * on, y + by[1] * on] as const),
});

/** A platform those go on from, its map being nobody's business here. */
const platform = (...onward: readonly Way[]): Platform => ({
  onward,
  chart: { from: [0, 0], to: [7, 5], rides: [], legs: [], stops: [] },
});

/** One line going east and west through (20, 20), and another that ends at (20, 40) from the south. */
const STATION: Stop = {
  name: 'Hezcod Central',
  at: [1, 1],
  seed: 7,
  platforms: [
    platform(
      way('Yorbip Square', 1, [20, 20], [-1, 0]),
      way('Duknem End', 1, [20, 20], [1, 0]),
    ),
    platform(way('Wegvus Hill', 4, [20, 40], [0, 1])),
  ],
};

const roomAt = (x: bigint, y: bigint): Room => ({ n: 20, x, y });
/** In the middle of a wall, which faces `u` east and `v` south. */
const facing = (u: number, v: number): WallMounted => ({
  at: { u: 0.5, v: 0.5 },
  facing: { u, v },
});
const told = (ways: readonly WayOn[]): string[] =>
  ways.map(({ pointed, ends }) => `${pointed} ${ends.join(' – ')}`);

describe('the ways on that a board tells', () => {
  it('are its own platform’s two along the track, left and right of a reader', () => {
    const room = roomAt(21n, 21n);
    // On the south wall, read looking south: east is to the left.
    assert.deepEqual(told(waysOn(STATION, room, facing(0, -1))), [
      'left Duknem End',
      'right Yorbip Square',
    ]);
    assert.deepEqual(told(waysOn(STATION, room, facing(0, 1))), [
      'left Yorbip Square',
      'right Duknem End',
    ]);
  });

  it('are ahead and behind on a wall across the end of a platform', () => {
    assert.deepEqual(told(waysOn(STATION, roomAt(26n, 21n), facing(-1, 0))), [
      'ahead Duknem End',
      'back Yorbip Square',
    ]);
  });

  it('are one where its line ends', () => {
    assert.deepEqual(told(waysOn(STATION, roomAt(21n, 43n), facing(-1, 0))), [
      'right Wegvus Hill',
    ]);
  });

  it('are in a hall the lines themselves, each once by its ends, toward its platform', () => {
    assert.deepEqual(told(waysOn(STATION, roomAt(20n, 29n), facing(1, 0))), [
      'left Wegvus Hill',
      'right Duknem End – Yorbip Square',
    ]);
  });
});

describe('the platform a map that hangs in a room is of', () => {
  it('is the one it is nearest to, in a hall between two as well', () => {
    const [across, down] = STATION.platforms;
    assert.equal(nearestPlatform(STATION, roomAt(21n, 21n)), across);
    assert.equal(nearestPlatform(STATION, roomAt(20n, 27n)), across);
    assert.equal(nearestPlatform(STATION, roomAt(20n, 34n)), down);
  });
});
