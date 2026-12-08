import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R, type Vec3 } from '@/island/shared/globe';

import { type RiverNetwork, STATION } from './network';
import { settled } from './settle';

/** A direction `metres` east of where the equator meets the prime meridian. */
const east = (metres: number): Vec3 => [
  Math.cos(metres / R),
  0,
  Math.sin(metres / R),
];

/** One river down the equator, a station every `step` metres, its water at `waters`. */
function reachOf(waters: readonly number[], step = 500): RiverNetwork {
  return {
    gridLevel: 5,
    reach: 3000,
    full: 30,
    stations: Float64Array.from(
      waters.flatMap((water, k) => [...east(k * step), water, 100]),
    ),
    cells: new Int32Array(),
    starts: new Int32Array(1),
    segments: Int32Array.from(waters.slice(1), (_, k) => k),
    lakeCells: new Int32Array(),
    lakeShores: new Float32Array(),
    lakeGrounds: new Float32Array(),
    rimCells: new Int32Array(),
    rimShores: new Float32Array(),
  };
}

const watersOf = ({ stations }: RiverNetwork) =>
  Array.from(
    { length: stations.length / STATION },
    (_, k) => stations[k * STATION + 3] ?? 0,
  );

/** Ground falling from 100 m to the sea at `coast` metres east, and under it past there. */
const coastAt = (coast: number) => (p: Vec3) =>
  100 * (1 - (Math.atan2(p[2], p[0]) * R) / coast);

describe('settled', () => {
  it('leaves water that lies under its ground alone', () => {
    const network = reachOf([50, 40, 30, 20]);
    assert.deepEqual(watersOf(settled(network, () => 500)), watersOf(network));
  });

  it('brings a river to the sea at sea level, between stations too', () => {
    // The coast lies between the third station and the fourth.
    const waters = watersOf(
      settled(reachOf([60, 58, 56, 54, 52]), coastAt(1250)),
    );
    assert.equal(waters[2], 0);
    assert.equal(waters[3], 0);
    assert.ok(waters.every((w, k) => k === 0 || w <= (waters[k - 1] ?? 0)));
  });

  it('eases a lowering out upstream', () => {
    const waters = watersOf(
      settled(reachOf(Array.from({ length: 12 }, () => 60)), coastAt(5400)),
    );
    for (let k = 1; k < waters.length; k += 1)
      assert.ok((waters[k - 1] ?? 0) - (waters[k] ?? 0) <= 0.02 * 500 + 1e-6);
  });
});
