import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CROSSROADS_ACROSS } from '@/cube/entities/world';

import { anyStation, fragmentOf, stationIn } from './any-station';

describe('a station nobody has chosen', () => {
  const stations = [1, 2, 3].map((seed) => anyStation(seed));

  it('is one to a seed, and another to another', () => {
    assert.deepEqual(anyStation(1), stations[0]);
    const crossroads = stations.map(({ station }) => station.at.join('/'));
    assert.equal(new Set(crossroads).size, stations.length);
  });

  it('is found again by what the URL ends in', () => {
    for (const watched of stations) {
      const fragment = fragmentOf(watched.station.at);
      assert.match(fragment, /^#\d+-\d+$/);
      assert.deepEqual(stationIn(fragment), watched);
    }
  });
});

describe('what a URL ends in', () => {
  it('is no station where it is none of its own, or off the floor', () => {
    const off = String(CROSSROADS_ACROSS);
    for (const fragment of ['', '#', '#12', '#1-2-3', `#${off}-0`, `#0-${off}`])
      assert.equal(stationIn(fragment), null);
  });

  it('is none at a crossroads no train stops at', () => {
    const [east, south] = anyStation(1).station.at;
    const about = [-1, 0, 1].flatMap((dx) =>
      [-1, 0, 1].map((dy) => stationIn(fragmentOf([east + dx, south + dy]))),
    );
    assert.ok(about.includes(null));
  });
});
