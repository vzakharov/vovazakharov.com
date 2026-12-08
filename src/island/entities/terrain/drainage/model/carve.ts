import { smoothstep } from '@/scene/shared/lib/ease';

import { R, type Vec3 } from '@/island/shared/globe';

import { valueNoise3 } from '../../height';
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
/**
 * A river's core under a coarse cut eases back into the land between one and
 * this many of the cut's vertex spacings from its middle: over a few of its
 * vertices, or its sides stand as bare walls the finer land loses.
 */
const CORE_EASE = 3;
const CORE_MOST = 2;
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

/**
 * A bank wanders in and out by up to this share of its shelf's run, by noise
 * over `WANDER_WAVES` (metres, longest first, each `WANDER_ROUGH` of the one
 * before's swing), so its water's edge has bays and points at every scale.
 */
const WANDER = 0.45;
const WANDER_WAVES = [210, 90, 41, 19, 8.7, 4, 1.8] as const;
const WANDER_ROUGH = 0.6;
/** The noise layer the banks wander by: any constant, the same in every world. */
const WANDER_SALT = 0x5e_a4_17;
/** The wander's typical swing for a unit amplitude: its octaves' root sum of squares. */
const WANDER_SWING = Math.hypot(
  ...WANDER_WAVES.map((_, k) => WANDER_ROUGH ** k),
);

/**
 * A river meanders off its course by noise over `MEANDER_WAVES` (metres,
 * longest first), each wave swinging it up to `MEANDER` of its length aside.
 * A river takes the bends of its own width: a wave fades in between
 * `MEANDER_FROM` river widths and out between `MEANDER_TO`, so the stations'
 * chords, hundreds of metres long, carry a winding channel.
 */
const MEANDER = 0.2;
const MEANDER_WAVES = [2400, 1100, 500, 230, 105, 48] as const;
const MEANDER_FROM = [5, 8] as const;
const MEANDER_TO = [12, 20] as const;
/** The noise layer rivers meander by: any constant, the same in every world. */
const MEANDER_SALT = 0x3e_a9_d1;
/**
 * A valley winds with its channel out to this many times the farthest its
 * water reaches, and keeps its course's line beyond.
 */
const MEANDER_HOLDS = 3;

/** How much of wave `wave` a river `width` metres wide meanders by, 0 to 1. */
const shareOf = (wave: number, width: number) =>
  smoothstep(MEANDER_FROM[0] * width, MEANDER_FROM[1] * width, wave) *
  (1 - smoothstep(MEANDER_TO[0] * width, MEANDER_TO[1] * width, wave));

/** The farthest a river `width` metres wide swings off its course, metres. */
const meanderMost = (width: number): number =>
  MEANDER_WAVES.reduce(
    (most, wave) => most + MEANDER * wave * shareOf(wave, width),
    0,
  );

/** How far a river `width` wide swings aside at `(x, y, z)` on its course, metres. */
function swingAt(x: number, y: number, z: number, width: number): number {
  let swing = 0;
  for (const [k, wave] of MEANDER_WAVES.entries()) {
    const share = shareOf(wave, width);
    if (share <= 0) continue;
    const at = R / wave;
    swing +=
      MEANDER *
      wave *
      share *
      valueNoise3(MEANDER_SALT + k, x * at, y * at, z * at);
  }
  return swing;
}

/**
 * How far a point lies from a meandering river's middle, metres: `distance`
 * from its course, whose nearest point is `nearest` (on the unit sphere) and
 * whose way there is `way`, the point lying `off` from `nearest` — the
 * channel swung aside by `swingAt` there, the swing fading out from `flood`,
 * the farthest its water reaches, to `MEANDER_HOLDS` of it. Continuous along
 * the course and across it.
 */
function meandered(
  nearest: readonly [number, number, number],
  way: readonly [number, number, number],
  off: readonly [number, number, number],
  distance: number,
  width: number,
  flood: number,
): number {
  const holds = MEANDER_HOLDS * flood;
  if (distance >= holds) return distance;
  const [cx, cy, cz] = nearest;
  const [sx, sy, sz] = way;
  // Across the course: the nearest point's up crossed with the way along.
  const nx = cy * sz - cz * sy;
  const ny = cz * sx - cx * sz;
  const nz = cx * sy - cy * sx;
  const size = Math.hypot(nx, ny, nz);
  if (size === 0) return distance;
  const across = (R * (off[0] * nx + off[1] * ny + off[2] * nz)) / size;
  const swing =
    swingAt(cx, cy, cz, width) * (1 - smoothstep(flood, holds, distance));
  return Math.sqrt(
    Math.max(0, distance * distance - across * across) + (across - swing) ** 2,
  );
}

/** How far a bank climbs before it reaches the water of a channel `depth` metres deep, metres. */
const bankRun = (depth: number) => Math.max(LEAST_BANK, BANK_RUN * depth);

/** How far past its bed's edge a channel `depth` metres deep has its shelf's outer edge, metres. */
const shelfRun = (depth: number) => (1 + SHELF_RUN) * bankRun(depth);

/**
 * How far from its meandering middle a river's water can reach where it
 * carries `flow` m³/s, metres: over its bank and its shelf, however far out
 * its bank wanders.
 */
export const shoreOf = (flow: number): number =>
  riverWidth(flow) / 2 + (1 + WANDER) * shelfRun(channelDepth(flow));

/**
 * How far from a river's course its water can reach, metres: its shore
 * however far its channel meanders, past which its carved ground stands over
 * its water wherever the ground does.
 */
export const floodOf = (flow: number): number =>
  shoreOf(flow) + meanderMost(riverWidth(flow));

/**
 * How far the banks wander at unit direction `(x, y, z)`, in `[-1, 1]` of
 * their swing: the octaves of `WANDER_WAVES` that relief `finest` metres
 * short draws without zigzag, which wants a wave over four of its vertices,
 * themselves half `finest` apart.
 */
function wanderAt(x: number, y: number, z: number, finest: number): number {
  let sum = 0;
  for (const [k, wave] of WANDER_WAVES.entries()) {
    const kept = finest > 0 ? smoothstep(2 * finest, 4 * finest, wave) : 1;
    if (kept <= 0) break;
    const at = R / wave;
    sum +=
      kept *
      WANDER_ROUGH ** k *
      valueNoise3(WANDER_SALT + k, x * at, y * at, z * at);
  }
  return Math.min(1, Math.max(-1, sum / WANDER_SWING));
}

/**
 * Calls `each` with every segment of `network` within its reach of the unit
 * direction `(x, y, z)`: the distance to its meandering middle (`meandered`),
 * metres, and the water and the flow at its nearest point.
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
    const nearest = [ax + t * sx, ay + t * sy, az + t * sz] as const;
    const off = [x - nearest[0], y - nearest[1], z - nearest[2]] as const;
    const distance = R * Math.hypot(...off);
    if (distance >= reach) continue;
    const water = stations[a + 3] ?? 0;
    const flowA = stations[a + 4] ?? 0;
    const flow = flowA + ((stations[b + 4] ?? 0) - flowA) * t;
    each(
      flow > 0
        ? meandered(
            nearest,
            [sx, sy, sz],
            off,
            distance,
            riverWidth(flow),
            floodOf(flow),
          )
        : distance,
      water + ((stations[b + 3] ?? 0) - water) * t,
      flow,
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
 * were cut from and nothing shows where a valley ends. Banks and shelf wander
 * in and out by `wanderAt`, so the water's edge is ragged at every scale the
 * ground is drawn at. Where the ground already lies under the banks the river
 * only cuts its bed into it. A cut narrower where it is than `finest` is left
 * out, and one up to twice that fades in. Continuous everywhere, tiles and
 * levels of detail notwithstanding: it reads nothing but the place.
 */
export function carved(
  network: RiverNetwork,
  p: Vec3,
  ground: number,
  finest = 0,
): number {
  if (ground < SEABED) return ground;
  const scale = 1 / Math.hypot(p[0], p[1], p[2]);
  const [x, y, z] = [p[0] * scale, p[1] * scale, p[2] * scale];
  const { reach } = network;
  let lowest = ground;
  let wander: number | null = null;
  const offer = (distance: number, water: number, flow: number) => {
    if (flow <= 0) return;
    const half = riverWidth(flow) / 2;
    const depth = channelDepth(flow);
    const least = Math.min(
      reach - half,
      (valleyDepth(flow) + depth) / SIDE_SLOPE,
    );
    // The ease is steepest halfway, at STEEPEST times its mean slope.
    const rim = Math.min(
      reach - half,
      Math.max(least, (STEEPEST * (ground - water)) / SIDE_SLOPE),
    );
    // Judged by the cut's own width here, a cut through high ground is wide
    // and every level that can draw it does, so levels of detail differ by
    // relief, not by the cut; only a shallow valley fades out.
    const strength =
      finest > 0 ? smoothstep(finest, 2 * finest, 2 * (half + rim)) : 1;
    const run = bankRun(depth);
    const shelf = shelfRun(depth);
    const dip = Math.max(LEAST_DIP, SHELF_DIP * depth);
    // Relief `finest` short is drawn by vertices half that apart, which can
    // all miss a narrower channel, though one always lies within their
    // spacing of it: a core that wide either side of the middle, up to
    // `CORE_MOST` shores, stays under the water, so coarse land still holds a
    // river its ribbon draws. It lowers the ground no more than a valley's
    // side falls over the core's ease, so a coarse level never stands a cut's
    // depth under the land a finer one leaves.
    const across = Math.min(finest / 2, CORE_MOST * shoreOf(flow));
    const core =
      across > 0 && distance < CORE_EASE * across
        ? ground -
          Math.min(
            Math.max(0, ground - water + dip),
            SIDE_SLOPE * CORE_EASE * across,
          ) *
            (1 - smoothstep(across, CORE_EASE * across, distance))
        : ground;
    if (strength <= 0) {
      if (core < lowest) lowest = core;
      return;
    }
    // The bed keeps its line; from the bed's edge out the bank wanders.
    const plain = distance - half;
    wander ??= wanderAt(x, y, z, finest);
    const off =
      plain > 0
        ? Math.max(
            0,
            plain + WANDER * shelf * wander * smoothstep(0, run, plain),
          )
        : plain;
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
    const offered = Math.min(
      core,
      ground - strength * (ground - Math.min(valley, bed)),
    );
    if (offered < lowest) lowest = offered;
  };
  nearby(network, x, y, z, offer);
  return lowest;
}

/**
 * How wide the river is whose water direction `p` (any length but zero) may
 * lie under — out over its shelf (`shoreOf` from its meandering channel,
 * which is what `nearby` measures from), past its bed — metres, or 0
 * where it lies under none; and the height a lake's water stands at there, or
 * `null` where no lake reaches. A lake reaches its own cells and its rim, as
 * coarse as the network's cells, so its water covers only the ground there
 * that lies under that height.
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
  const cell = cellAt(network.gridLevel, p);
  const slot = cellSlot(network.lakeCells, cell);
  if (slot >= 0) return { river, lake: network.lakeShores[slot] ?? null };
  const rim = cellSlot(network.rimCells, cell);
  return { river, lake: rim < 0 ? null : (network.rimShores[rim] ?? null) };
}
