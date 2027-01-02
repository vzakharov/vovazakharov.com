import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  ALL_LOOKS,
  STATION_DYES,
  stationColumn,
  stationDyes,
  stationLook,
} from './station-look';

const SEEDS = Array.from({ length: 2000 }, (_, seed) => seed);

describe('a station’s look', () => {
  it('is the same for one word every time, and one there is', () => {
    for (const seed of SEEDS) {
      const look = stationLook(seed);
      assert.equal(stationLook(seed), look);
      assert.ok(Number.isInteger(look) && look >= 0 && look < ALL_LOOKS);
    }
  });

  it('is hardly ever another station’s too', () => {
    const looks = new Set(SEEDS.map((seed) => stationLook(seed)));
    assert.ok(looks.size > 0.99 * SEEDS.length, String(looks.size));
  });

  it('comes in every colour and with every column', () => {
    const looks = SEEDS.map((seed) => stationLook(seed));
    const dyes = new Set(looks.map((look) => stationDyes(look)));
    const columns = new Set(looks.map((look) => stationColumn(look)));
    assert.equal(dyes.size, STATION_DYES.length);
    assert.equal(columns.size, 4);
  });
});
