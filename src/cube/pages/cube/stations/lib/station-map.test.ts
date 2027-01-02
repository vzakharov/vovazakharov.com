import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Stop } from '@/cube/entities/world';

import { stationMap } from './station-map';

/** Two lines that touch at the station and part, and one that goes past the map's side. */
const STATION: Stop = {
  name: 'Hezcod Park',
  at: [100, 200],
  seed: 7,
  legs: [
    { from: [99, 200], to: [100, 200], inkNumber: 1 },
    { from: [100, 200], to: [100, 201], inkNumber: 1 },
    { from: [100, 199], to: [100, 200], inkNumber: 4 },
    { from: [100, 200], to: [101, 200], inkNumber: 4 },
  ],
  stops: [
    { name: 'Hezcod Park', at: [100, 200] },
    { name: 'Yorbip Square', at: [101, 200] },
    { name: 'Duknem End', at: [109, 200] },
  ],
  platforms: [],
};

describe('a station’s map', () => {
  const { bends, stations } = stationMap(STATION);

  it('has each line turn at its own side of where two meet', () => {
    const here = bends.filter(({ via }) => via.every((by) => by === 0));
    assert.deepEqual(here, [
      { inkNumber: 1, from: [-0.5, 0], via: [0, 0], to: [0, 0.5] },
      { inkNumber: 4, from: [0, -0.5], via: [0, 0], to: [0.5, 0] },
    ]);
  });

  it('ends a line where it goes no farther', () => {
    const east = bends.filter(({ via: [by] }) => by === 1);
    assert.deepEqual(east, [
      { inkNumber: 4, from: [0.5, 0], via: [1, 0], to: [1, 0] },
    ]);
  });

  it('marks the stations on it, this one, and where to change', () => {
    assert.deepEqual(stations, [
      { name: 'Hezcod Park', on: [0, 0], isHere: true, isChange: true },
      { name: 'Yorbip Square', on: [1, 0], isHere: false, isChange: false },
    ]);
  });
});
