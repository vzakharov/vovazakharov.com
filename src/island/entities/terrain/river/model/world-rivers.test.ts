import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { R, type Vec3 } from '@/island/shared/globe';

import { sampleSphereField } from '../../coast-field';
import { carved, STATION } from '../../drainage';
import { detailedCoast, heightAtSphere } from '../../height';
import { openSphereWorld } from '../../world';
import { worldRivers } from './world-rivers';

/** Metres either side of a course the places are drawn from. */
const ASIDE = 1500;
/** Metres a place stands over its river's water at least: on its banks. */
const ABOVE = 30;
const PLACES = 1500;
/** Spreads the places across the courses evenly, none repeating. */
const GOLDEN = (Math.sqrt(5) - 1) / 2;

async function worldOne() {
  const { field, seed } = await openSphereWorld('1');
  const coast = detailedCoast((p) => sampleSphereField(field, p), seed);
  const { network } = worldRivers('1', coast, seed);
  return { coast, seed, network };
}

describe("world 1's rivers between two levels of detail", () => {
  const world = worldOne();

  // A tile draws the land cut at its own finest relief and its parent at
  // twice that; where they disagree past the ground's own difference, the
  // banks tear into strips as the tiles swap.
  for (const finest of [30, 120, 500]) {
    it(`cuts its banks alike at ${String(finest)} m and twice that`, async () => {
      const { coast, seed, network } = await world;
      const { stations } = network;
      const count = stations.length / STATION;
      const at = (k: number): Vec3 => [
        stations[k * STATION] ?? 0,
        stations[k * STATION + 1] ?? 0,
        stations[k * STATION + 2] ?? 0,
      ];
      let judged = 0;
      for (let n = 0; n < PLACES; n += 1) {
        const k = 1 + Math.floor(((n + 0.5) / PLACES) * (count - 2));
        const p = at(k);
        const q = at(k + 1);
        const along: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        // Consecutive stations of two reaches lie far apart.
        if (R * Math.hypot(...along) > 5000) continue;
        const side: Vec3 = [
          p[1] * along[2] - p[2] * along[1],
          p[2] * along[0] - p[0] * along[2],
          p[0] * along[1] - p[1] * along[0],
        ];
        const off =
          ((2 * ((n * GOLDEN) % 1) - 1) * ASIDE) / R / Math.hypot(...side);
        const x: Vec3 = [
          p[0] + side[0] * off,
          p[1] + side[1] * off,
          p[2] + side[2] * off,
        ];
        const fine = heightAtSphere(coast, seed, x, finest);
        const coarse = heightAtSphere(coast, seed, x, 2 * finest);
        if (fine - (stations[k * STATION + 3] ?? 0) < ABOVE) continue;
        judged += 1;
        const apart = Math.abs(
          carved(network, x, fine, finest) -
            carved(network, x, coarse, 2 * finest),
        );
        const bound = Math.abs(fine - coarse) + finest / 4;
        assert.ok(apart <= bound, `${apart} m apart, ${bound} allowed`);
      }
      assert.ok(judged > PLACES / 10, `${String(judged)} places judged`);
    });
  }
});
