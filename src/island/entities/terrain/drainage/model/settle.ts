import { cross, R, scaled, sub, sum, type Vec3 } from '@/island/shared/globe';

import { floodOf } from './carve';
import { type RiverNetwork, STATION } from './network';

/** A river's water stands at least this far under the ground at its course and its flood's edges (`floodOf`), metres. */
const UNDER_GROUND = 0.5;
/** Ground this far over a station's water is past any relief that could reach under it, metres: the edges of its flood go unsampled. */
const CLEAR = 8;
/** A segment is sampled along its length where ground at either end comes within this of the water, metres. */
const SEGMENT_CLEAR = 1;
/** A segment near its ground is sampled at least this often along it, metres. */
const SAMPLE_EVERY = 400;
/** How fast a lowering eases out upstream: metres of it given back a metre of course. */
const EASE = 0.02;

/**
 * `network` with every station's water lowered onto the land it crosses: no
 * higher than `ground` — the fine ground's height over a direction, metres —
 * less `UNDER_GROUND`, at the station, at its flood's two edges and along its
 * segments, nor than the station before it on its course, nor than any other
 * station at its place, where reaches meet; never under the sea's level; and a
 * lowering eased out upstream at `EASE`, so the water's surface never steps. A
 * network's water is the coarse cells' filled surface less a valley's depth,
 * which can stand over ground lower than its cell, most of all where the coast
 * cuts through a cell and the river runs on over the sea to the next cell's
 * centre.
 */
export function settled(
  network: RiverNetwork,
  ground: (p: Vec3) => number,
): RiverNetwork {
  const stations = Float64Array.from(network.stations);
  const count = stations.length / STATION;
  const joined = new Uint8Array(count);
  for (const segment of network.segments) joined[segment] = 1;
  const place = (k: number): Vec3 => [
    stations[k * STATION] ?? 0,
    stations[k * STATION + 1] ?? 0,
    stations[k * STATION + 2] ?? 0,
  ];
  const first = Float64Array.from(
    { length: count },
    (_, k) => stations[k * STATION + 3] ?? 0,
  );
  const ceiling = [...first];
  const lower = (k: number, to: number) => {
    ceiling[k] = Math.min(ceiling[k] ?? 0, Math.max(0, to - UNDER_GROUND));
  };
  const metres = (k: number) => R * Math.hypot(...sub(place(k + 1), place(k)));

  /** The lowest ground sampled at each station, metres. */
  const lowest = new Float64Array(count);
  for (let k = 0; k < count; k += 1) {
    const p = place(k);
    lowest[k] = ground(p);
    if ((lowest[k] ?? 0) >= (first[k] ?? 0) + CLEAR) continue;
    const before = k > 0 && joined[k - 1] === 1 ? place(k - 1) : p;
    const after = joined[k] === 1 ? place(k + 1) : p;
    const sideways = cross(p, sub(after, before));
    const size = Math.hypot(...sideways);
    if (size === 0) continue;
    const reach = floodOf(stations[k * STATION + 4] ?? 0) / R / size;
    for (const side of [-1, 1])
      lowest[k] = Math.min(
        lowest[k] ?? 0,
        ground(sum(p, scaled(sideways, side * reach))),
      );
  }
  for (let k = 0; k < count; k += 1) lower(k, lowest[k] ?? 0);
  const close = (k: number) =>
    (lowest[k] ?? 0) < (first[k] ?? 0) + SEGMENT_CLEAR;
  // Between two stations the water is drawn on a line, so a sample under it
  // lowers both ends.
  for (let k = 0; k + 1 < count; k += 1) {
    if (joined[k] !== 1 || (!close(k) && !close(k + 1))) continue;
    const a = place(k);
    const b = place(k + 1);
    const samples = Math.ceil(metres(k) / SAMPLE_EVERY);
    for (let s = 1; s < samples; s += 1) {
      const t = s / samples;
      const under = ground(sum(a, scaled(sub(b, a), t)));
      lower(k, under);
      lower(k + 1, under);
    }
  }

  // Stations at one place are the reaches meeting at a confluence.
  const byPlace = new Map<string, number[]>();
  for (let k = 0; k < count; k += 1) {
    const key = place(k).join(',');
    const at = byPlace.get(key);
    if (at === undefined) byPlace.set(key, [k]);
    else at.push(k);
  }
  const meetings = [...byPlace.values()].filter((at) => at.length > 1);
  const water = [...ceiling];
  const cap = (k: number, to: number) => {
    if ((water[k] ?? 0) <= to) return false;
    water[k] = to;
    return true;
  };
  // Each pass carries a lowering at least one confluence further along.
  for (let changed = true; changed; ) {
    changed = false;
    for (let k = 0; k + 1 < count; k += 1)
      if (joined[k] === 1) changed = cap(k + 1, water[k] ?? 0) || changed;
    for (let k = count - 2; k >= 0; k -= 1)
      if (joined[k] === 1) {
        const given =
          (first[k + 1] ?? 0) - (water[k + 1] ?? 0) - EASE * metres(k);
        changed = cap(k, Math.max(0, (first[k] ?? 0) - given)) || changed;
      }
    for (const at of meetings) {
      const least = Math.min(...at.map((k) => water[k] ?? 0));
      for (const k of at) changed = cap(k, least) || changed;
    }
  }
  for (let k = 0; k < count; k += 1) stations[k * STATION + 3] = water[k] ?? 0;
  return { ...network, stations };
}
