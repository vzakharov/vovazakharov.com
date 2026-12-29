import { clamp01, lerp, ramp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  forward,
  plus,
  type Quad,
  type Room,
  times,
  UP,
  type Vec3,
} from '@/cube/entities/world';
import { bar, block, heading, panel } from '@/cube/features/happenings';

import { MUG_WATER } from './cat-in-a-mug-body';
import { BLOWS, FILLING, POURS, SHAKES } from './cat-in-a-mug-idle';
import {
  MUG_PLACES,
  type Standing,
  type Stretch,
  strolled,
} from './cat-in-a-mug-night';

const WET = { stuff: 'plastic', tint: MUG_WATER } as const;
/** What falls speeds up by, in room sides a second a second. */
const FALLS = 1.96;

const shapes = rollWith(
  roll.over(
    roll.key({ drop: roll.int }),
    roll.struct({
      way: roll.uniform(0, 2 * Math.PI),
      out: roll.uniform(0.06, 0.2),
      up: roll.uniform(0.05, 0.4),
      after: roll.uniform(0, 1),
      size: roll.uniform(0.6, 1.3),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/cat-in-a-mug/drop/${path}`),
);

/** A flat eight-sided film of water about `at`, `[east, south]` its halves. */
function film(room: Room, at: Vec3, halves: readonly [number, number]): Quad[] {
  const [east, south] = halves;
  if (Math.min(east, south) < 1e-5) return [];
  const corner = (nth: number): Vec3 => {
    const angle = ((nth + 0.5) / 8) * 2 * Math.PI;
    return plus(at, [east * Math.cos(angle), 0, south * Math.sin(angle)]);
  };
  return [0, 1, 2].map((strip) =>
    panel(
      room,
      [corner(strip), corner(7 - strip), corner(6 - strip), corner(strip + 1)],
      WET,
    ),
  );
}

/** Water running through `points`, `wide` across towards `side`, and thinner the lower it is. */
const running = (
  room: Room,
  points: readonly Vec3[],
  wide: number,
  side: Vec3,
): Quad[] =>
  points.slice(1).flatMap((to, leg) => {
    const from = points[leg];
    const thins = 1 - (0.35 * leg) / points.length;
    return from === undefined
      ? []
      : bar(room, [from, to], [wide * thins, 0.0022], side, WET);
  });

/** The tap held down, the basin filling and running over its lip into the mug before it, `t` seconds into it. */
function filling(room: Room, u: number, t: number): Quad[] {
  const { opens, brims, over, shuts, still } = FILLING;
  const { spout, pool, lip } = MUG_PLACES;
  const high = ramp(t, opens + 0.6, brims) * (1 - 0.94 * ramp(t, shuts, 84));
  const level = lerp(0.146, pool.up, high);
  const spread = Math.sqrt(high);
  const runs = t > opens && t < shuts;
  const spills = ramp(t, over - 1, over) * (1 - ramp(t, shuts, still));
  const arc = Array.from({ length: 6 }, (_, step): Vec3 => {
    const down = (step / 5) * 0.034;
    return [u, lip.up - down, lip.v + 0.13 * Math.sqrt((2 * down) / FALLS)];
  });
  return [
    ...film(room, [u, level, pool.v], [0.037 * spread, 0.025 * spread]),
    ...(runs
      ? bar(
          room,
          [
            [u, spout.up, spout.v],
            [u, level, spout.v],
          ],
          [0.0045, 0.0045],
          [1, 0, 0],
          WET,
        )
      : []),
    ...(spills > 0.02
      ? [
          ...bar(
            room,
            [
              [u, pool.up + 0.0012, pool.v + 0.02],
              [u, lip.up, lip.v],
            ],
            [0.03 * spills, 0.0015],
            [1, 0, 0],
            WET,
          ),
          ...running(room, arc, 0.03 * spills, [1, 0, 0]),
        ]
      : []),
  ];
}

/** The mug poured out from its lowest edge, `rim`, looking along `yaw`, and what is on the floor finding the drain. */
function pouring(room: Room, rim: Vec3, yaw: number, t: number): Quad[] {
  const { from, to } = POURS;
  const flow = ramp(t, from - 0.6, from + 2) * (1 - ramp(t, to - 5, to + 0.6));
  const takes = Math.sqrt((2 * Math.max(rim[1], 0.001)) / FALLS);
  const way = forward(yaw);
  const points = Array.from({ length: 6 }, (_, step): Vec3 => {
    const s = (step / 5) * takes;
    return plus(plus(rim, times(way, 0.16 * s)), [0, -(FALLS / 2) * s * s, 0]);
  });
  const lies = ramp(t, from, from + 7) * (1 - ramp(t, to - 1, to + 18));
  const { drain } = MUG_PLACES;
  return [
    ...(flow > 0.03
      ? running(room, points, 0.034 * flow, heading(yaw)([0, 0, 1]))
      : []),
    ...film(
      room,
      [drain.u, 0.0016, drain.v + 0.012 * lies],
      [0.062 * Math.sqrt(lies), 0.048 * Math.sqrt(lies)],
    ),
  ];
}

/** What a wet cat shakes off itself at `at`, `t` seconds into it. */
function shaking(room: Room, at: Vec3, t: number): Quad[] {
  return Array.from({ length: 34 }, (_, drop) => {
    const { way, out, up, after, size } = shapes.at({ drop });
    const s = t - after * (SHAKES.lasts - 0.4) - 0.2;
    const high = at[1] + up * s - (FALLS / 2) * s * s;
    if (s <= 0 || high <= 0.002) return [];
    const side = 0.0034 * size;
    return block(
      room,
      [at[0] + out * s * Math.cos(way), high, at[2] + out * s * Math.sin(way)],
      [side, side * 1.5, side],
      heading(way),
      WET,
    );
  }).flat();
}

/** Seconds a drop spilt on the floor takes to dry. */
const DRIES = 75;
const DRIPS_EVERY = 0.9;

/** The drops it has let fall on a walk with the mug full, drying in the order they fell. */
function trail(
  room: Room,
  walk: Stretch & { does: 'walk' },
  t: number,
): Quad[] {
  const count = Math.floor((walk.to - walk.from) / DRIPS_EVERY);
  return Array.from({ length: count }, (_, drip) => {
    const fell = walk.from + (drip + 0.5) * DRIPS_EVERY;
    const { way, size, after } = shapes.at({
      drop: 1000 * walk.inOrder + drip,
    });
    const dries = clamp01((t - fell) / (DRIES * (0.6 + 0.4 * after)));
    if (t <= fell || dries >= 1) return [];
    const { u, v } = strolled(walk, fell);
    const half = 0.0052 * size * Math.sqrt(1 - dries);
    return film(
      room,
      [u + 0.05 * Math.cos(way), 0.0013, v + 0.05 * Math.sin(way)],
      [half, half * 0.8],
    );
  }).flat();
}

/** The dryer's warm air, drawn as air is: three lines that waver. */
function blowing(room: Room, t: number): Quad[] {
  const { dryer } = MUG_PLACES;
  const blows = ramp(t, BLOWS.from, BLOWS.from + 0.8);
  if (blows === 0 || t > BLOWS.to) return [];
  return [-1, 0, 1].flatMap((line) => {
    const points = Array.from({ length: 6 }, (_, step): Vec3 => {
      const forth = (step / 5) * 0.064 * blows;
      const waver = 0.0035 * Math.sin(8 * t - 1.6 * step + 2 * line);
      return [
        dryer.u + line * (0.007 + 0.2 * forth) + waver,
        dryer.up - 0.003 - 0.35 * forth,
        dryer.v - forth,
      ];
    });
    return points.slice(1).flatMap((to, leg) => {
      const from = points[leg];
      return from === undefined
        ? []
        : bar(room, [from, to], [0.0011, 0.0011], UP, {
            stuff: 'paper',
            tint: 0xf4_e6_cc,
          });
    });
  });
}

/** Where water comes from at an instant: the mug's lowest edge, and the head of whoever is wet. */
export type Wetting = { rim: Vec3; crown: Vec3 };

/** All the water that is out of the mug, and the air of the dryer, `t` seconds into the night. */
export const splashed = (
  room: Room,
  night: readonly Stretch[],
  { rim, crown }: Wetting,
  t: number,
): Quad[] =>
  night.flatMap((stretch) => {
    const { from, to, does, brimful } = stretch;
    if (t < from || t > to + DRIES) return [];
    if (does === 'walk') return brimful[0] > 0.5 ? trail(room, stretch, t) : [];
    if (t > to) return [];
    const into = t - from;
    const at: Standing = stretch.at;
    if (does === 'fill') {
      return [
        ...filling(room, at.u, into),
        ...shaking(room, crown, into - SHAKES.fill),
      ];
    }
    if (does === 'pour') {
      return [
        ...pouring(room, rim, at.yaw, into),
        ...shaking(room, crown, into - SHAKES.pour),
      ];
    }
    return does === 'dry' ? blowing(room, into) : [];
  });
