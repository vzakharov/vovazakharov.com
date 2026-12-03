import { R, type Vec3 } from '@/island/shared/globe';

import { riverWidth } from './course';
import { cellAt } from './drainage-grid';
import {
  cellSlot,
  channelDepth,
  type RiverNetwork,
  STATION,
  valleyDepth,
} from './network';

/**
 * A valley's sides are no steeper than this where the network's reach lets
 * them run out: its rim lies as far from the banks as that takes, for the
 * depth its river cuts or the depth the ground there stands over the water,
 * whichever is more.
 */
const SIDE_SLOPE = 0.2;
/** A smoothstep's steepest slope over its mean. */
const STEEPEST = 1.5;
/** The share of a channel's depth its banks stand over the bed's edge; the rest the bed dips to its middle. */
const BANK_SHARE = 0.6;
/** A bank climbs over this many times its height, and over `LEAST_BANK` metres at least. */
const BANK_RUN = 3;
const LEAST_BANK = 3;
/** Ground this far under the sea is past any river's shaping, metres. */
const SEABED = -60;
/** A dry bed is cut into ground that stands above this, fading out to the sea's level, metres. */
const BED_FROM = -10;

/**
 * Past its bank a river's shelf runs this many bank runs out, from under its
 * water by `SHELF_DIP` of the channel's depth, and `LEAST_DIP` metres at
 * least, up to its water's height: the ground's own relief over the shelf
 * decides where along it the water ends, as it decides the sea's shore.
 */
const SHELF_RUN = 4;
const SHELF_DIP = 0.3;
const LEAST_DIP = 0.3;

/** How far a bank climbs before it reaches the water of a channel `depth` metres deep, metres. */
const bankRun = (depth: number) => Math.max(LEAST_BANK, BANK_RUN * depth);

/**
 * How far from a river's middle its banks reach where it carries `flow` m³/s,
 * metres: past its bed's edge, to where its shelf begins.
 */
export const shoreOf = (flow: number): number =>
  riverWidth(flow) / 2 + bankRun(channelDepth(flow));

/**
 * How far from a river's middle its water can reach where it carries `flow`
 * m³/s, metres: to its shelf's outer edge, past which its carved ground
 * stands over its water wherever the ground does.
 */
export const floodOf = (flow: number): number =>
  shoreOf(flow) + SHELF_RUN * bankRun(channelDepth(flow));

const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * Calls `each` with every segment of `network` within its reach of the unit
 * direction `(x, y, z)`: the distance to it, metres, and the water and the
 * flow at its nearest point.
 */
function nearby(
  network: RiverNetwork,
  x: number,
  y: number,
  z: number,
  each: (distance: number, water: number, flow: number) => void,
): void {
  const { stations, cells, starts, segments, reach, gridLevel } = network;
  const slot = cellSlot(cells, cellAt(gridLevel, [x, y, z]));
  if (slot < 0) return;
  const end = starts[slot + 1] ?? 0;
  for (let k = starts[slot] ?? 0; k < end; k += 1) {
    const a = (segments[k] ?? 0) * STATION;
    const b = a + STATION;
    const ax = stations[a] ?? 0;
    const ay = stations[a + 1] ?? 0;
    const az = stations[a + 2] ?? 0;
    const sx = (stations[b] ?? 0) - ax;
    const sy = (stations[b + 1] ?? 0) - ay;
    const sz = (stations[b + 2] ?? 0) - az;
    const along =
      ((x - ax) * sx + (y - ay) * sy + (z - az) * sz) /
      (sx * sx + sy * sy + sz * sz);
    const t = Math.min(1, Math.max(0, along));
    const distance =
      R * Math.hypot(x - ax - t * sx, y - ay - t * sy, z - az - t * sz);
    if (distance >= reach) continue;
    const water = stations[a + 3] ?? 0;
    const flow = stations[a + 4] ?? 0;
    each(
      distance,
      water + ((stations[b + 3] ?? 0) - water) * t,
      flow + ((stations[b + 4] ?? 0) - flow) * t,
    );
  }
}

/**
 * The land's height over direction `p` (any length but zero) once the rivers
 * of `network` have shaped it, metres: `ground`, the height there without
 * them, or lower. `finest` is the shortest relief drawn there, metres, as the
 * ground's own detail cut is.
 *
 * Each river within reach offers a height, and the lowest of them and the
 * ground stands. A river's bed is as wide as the river and dips to a
 * channel's depth under its water in the middle; banks climb from its edges
 * onto a shelf a little under the water, which rises to the water's height
 * over `SHELF_RUN` bank runs, and from there the valley eases into the land: the
 * ground's own relief over the banks, scaled from nothing beside them to the
 * whole of it at the valley's rim, so a valley's sides keep the hills they
 * were cut from and nothing shows where a valley ends. Where the ground
 * already lies under the banks the river only cuts its bed into it. A valley
 * narrower than `finest` is left out, and one up to twice that fades in; so
 * does a valley's side from the river's head, as its flow grows. Continuous everywhere, tiles
 * and levels of detail notwithstanding: it reads nothing but the place.
 */
export function carved(
  network: RiverNetwork,
  p: Vec3,
  ground: number,
  finest = 0,
): number {
  if (ground < SEABED) return ground;
  const scale = 1 / Math.hypot(p[0], p[1], p[2]);
  const { reach, full } = network;
  let lowest = ground;
  const offer = (distance: number, water: number, flow: number) => {
    if (flow <= 0) return;
    const half = riverWidth(flow) / 2;
    const depth = channelDepth(flow);
    const least = Math.min(
      reach - half,
      (valleyDepth(flow) + depth) / SIDE_SLOPE,
    );
    const shown =
      finest > 0 ? smoothstep(finest, 2 * finest, 2 * (half + least)) : 1;
    const off = distance - half;
    const run = bankRun(depth);
    const shelf = run + SHELF_RUN * run;
    // The channel out to its shelf's edge is cut whole wherever the river
    // flows at all, so its water is never under the ground; the valley's sides
    // fade in from its head.
    const strength =
      shown *
      Math.max(smoothstep(0, full, flow), 1 - smoothstep(0, shelf, off));
    if (strength <= 0) return;
    // The ease is steepest halfway, at STEEPEST times its mean slope.
    const rim = Math.min(
      reach - half,
      Math.max(least, (STEEPEST * (ground - water)) / SIDE_SLOPE),
    );
    const dip = Math.max(LEAST_DIP, SHELF_DIP * depth);
    const banks =
      off > 0
        ? water -
          BANK_SHARE * depth * (1 - smoothstep(0, run, off)) -
          dip * (1 - smoothstep(run, shelf, off))
        : water - depth * (1 - (1 - BANK_SHARE) * (distance / half) ** 2) - dip;
    const valley =
      banks + Math.max(0, ground - banks) * smoothstep(0, rim, off);
    const bed =
      ground -
      depth *
        (1 - smoothstep(0.7 * half, half + Math.max(1, 0.2 * half), distance)) *
        smoothstep(BED_FROM, 0, ground);
    const offered = ground - strength * (ground - Math.min(valley, bed));
    if (offered < lowest) lowest = offered;
  };
  nearby(network, p[0] * scale, p[1] * scale, p[2] * scale, offer);
  return lowest;
}

/**
 * How wide the river is whose water direction `p` (any length but zero) lies
 * under — out to its shore (`shoreOf`), past its bed — metres, or 0 where it
 * lies under none; and the height a lake's water stands at there, or `null`
 * outside every lake. A lake is as coarse as the network's cells.
 */
export function waterAt(
  network: RiverNetwork,
  p: Vec3,
): { readonly river: number; readonly lake: number | null } {
  const scale = 1 / Math.hypot(p[0], p[1], p[2]);
  let river = 0;
  nearby(
    network,
    p[0] * scale,
    p[1] * scale,
    p[2] * scale,
    (distance, _water, flow) => {
      if (flow > 0 && distance <= shoreOf(flow))
        river = Math.max(river, riverWidth(flow));
    },
  );
  const slot = cellSlot(network.lakeCells, cellAt(network.gridLevel, p));
  return { river, lake: slot < 0 ? null : (network.lakeShores[slot] ?? null) };
}
