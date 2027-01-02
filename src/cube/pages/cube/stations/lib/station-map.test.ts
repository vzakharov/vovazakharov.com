import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Chart, Stop } from '@/cube/entities/world';

import { stationMap } from './station-map';

/** A line that turns south at the station, and another that touches it there and goes on east, past the map's side. */
const CHART: Chart = {
  from: [97, 198],
  to: [104, 203],
  rides: [
    { minutes: 2, halfway: [100, 200] },
    { minutes: 1, halfway: [100, 200.5] },
  ],
  legs: [
    { from: [99, 200], to: [100, 200], inkNumber: 1, isOfLine: true },
    { from: [100, 200], to: [100, 201], inkNumber: 1, isOfLine: true },
    { from: [100, 199], to: [100, 200], inkNumber: 4, isOfLine: false },
    { from: [100, 200], to: [101, 200], inkNumber: 4, isOfLine: false },
  ],
  stops: [
    { name: 'Hezcod Park', at: [100, 200], isOfLine: true },
    { name: 'Yorbip Square', at: [101, 200], isOfLine: false },
    { name: 'Duknem End', at: [104, 200], isOfLine: false },
  ],
};
const STATION: Stop = {
  name: 'Hezcod Park',
  at: [100, 200],
  seed: 7,
  platforms: [{ onward: [], chart: CHART }],
};

describe('a station’s map', () => {
  const { squares, bends, rides, stations } = stationMap(STATION, CHART);

  it('is as many squares as its chart has', () => {
    assert.deepEqual(squares, { wide: 7, tall: 5 });
  });

  it('has each line turn at its own side of where two meet, its own on top', () => {
    const here = bends.filter(({ via: [x, y] }) => x === 3 && y === 2);
    assert.deepEqual(here, [
      {
        inkNumber: 4,
        isOfLine: false,
        from: [3, 1.5],
        via: [3, 2],
        to: [3.5, 2],
      },
      {
        inkNumber: 1,
        isOfLine: true,
        from: [2.5, 2],
        via: [3, 2],
        to: [3, 2.5],
      },
    ]);
  });

  it('ends a line where it goes no farther', () => {
    const east = bends.filter(({ via: [x] }) => x === 4);
    assert.deepEqual(east, [
      {
        inkNumber: 4,
        isOfLine: false,
        from: [3.5, 2],
        via: [4, 2],
        to: [4, 2],
      },
    ]);
  });

  it('tells a ride halfway along it, round the corner where that is at one', () => {
    assert.deepEqual(rides, [
      { minutes: 2, from: [2.5, 2], via: [3, 2], to: [3, 2.5] },
      { minutes: 1, from: [3, 2.5], via: [3, 2.5], to: [3, 2.5] },
    ]);
  });

  it('marks the stations on it, this one, and where to change, none on its edge', () => {
    assert.deepEqual(stations, [
      {
        name: 'Yorbip Square',
        isOfLine: false,
        on: [4, 2],
        isHere: false,
        isChange: false,
      },
      {
        name: 'Hezcod Park',
        isOfLine: true,
        on: [3, 2],
        isHere: true,
        isChange: true,
      },
    ]);
  });
});
