import { lerp, ramp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  type InRoom,
  plus,
  type Quad,
  type Room,
  UP,
  type Vec3,
  type WallMounted,
} from '@/cube/entities/world';
import type { Basin, Fitted } from '@/cube/features/decor';
import { bar, block, heading, panel } from '@/cube/features/happenings';

import { offSheet } from '../../../scene';
import { BLOWS, SHAKES } from '../../acts';
import { MUG_WATER } from '../../figure';
import { FILLING, POURS, type Round, stoodAt, type Stretch } from '../../night';

const WET = { stuff: 'plastic', tint: MUG_WATER } as const;
/** What falls speeds up by, in room sides a second a second. */
const FALLS = 1.96;

/** How high the mug's rim is, in room sides, where water comes into it. */
const RIM_UP = 0.137;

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

/** A place before what is mounted on a wall: so far along that, so high, and so far out of it. */
type Before = (along: number, up: number, out: number) => Vec3;

const beforeOf =
  (mounted: WallMounted): Before =>
  (along, up, out) =>
    offSheet(mounted, [out, up, -along]);

/** The way along the wall something is mounted on. */
const asideOf = ({ facing }: WallMounted): Vec3 => [facing.v, 0, -facing.u];

/** A flat eight-sided film of water, `placeAt` telling where a point of it so far across and so far down is, `halves` of that being as far as it goes. */
function film(
  room: Room,
  placeAt: (across: number, down: number) => Vec3,
  [across, down]: readonly [number, number],
): Quad[] {
  if (Math.min(across, down) < 1e-5) return [];
  const corner = (nth: number): Vec3 => {
    const angle = ((nth + 0.5) / 8) * 2 * Math.PI;
    return placeAt(across * Math.cos(angle), down * Math.sin(angle));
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
function filling(room: Room, basin: Basin, t: number): Quad[] {
  const { opens, brims, over, shuts, still } = FILLING;
  const { spout, pool, lip } = basin;
  const [before, side] = [beforeOf(basin), asideOf(basin)];
  const high = ramp(t, opens + 0.6, brims) * (1 - 0.94 * ramp(t, shuts, 84));
  const level = lerp(pool.starts, pool.highUp, high);
  const spread = Math.sqrt(high);
  const runs = t > opens && t < shuts;
  const spills = ramp(t, over - 1, over) * (1 - ramp(t, shuts, still));
  const arc = Array.from({ length: 6 }, (_, step): Vec3 => {
    const down = (step / 5) * Math.max(0, lip.highUp - RIM_UP);
    const out = 0.13 * Math.sqrt((2 * down) / FALLS);
    return before(0, lip.highUp - down, lip.offWall + out);
  });
  return [
    ...film(
      room,
      (across, down) => before(across, level, pool.offWall + down),
      [pool.wide * spread, pool.deep * spread],
    ),
    ...(runs
      ? bar(
          room,
          [
            before(0, spout.highUp, spout.offWall),
            before(0, level, spout.offWall),
          ],
          [0.0045, 0.0045],
          side,
          WET,
        )
      : []),
    ...(spills > 0.02
      ? [
          ...bar(
            room,
            [
              before(0, pool.highUp + 0.0012, pool.offWall + 0.02),
              before(0, lip.highUp, lip.offWall),
            ],
            [0.03 * spills, 0.0015],
            side,
            WET,
          ),
          ...running(room, arc, 0.03 * spills, side),
        ]
      : []),
  ];
}

/** The mug poured out from its lowest edge, `rim`, towards the wall the `drain` is before, and what is on the floor finding that. */
function pouring(room: Room, rim: Vec3, drain: WallMounted, t: number): Quad[] {
  const { from, to } = POURS;
  const flow = ramp(t, from - 0.6, from + 2) * (1 - ramp(t, to - 5, to + 0.6));
  const takes = Math.sqrt((2 * Math.max(rim[1], 0.001)) / FALLS);
  const { u, v } = drain.facing;
  const points = Array.from({ length: 6 }, (_, step): Vec3 => {
    const s = (step / 5) * takes;
    const out = -0.16 * s;
    return plus(rim, [out * u, -(FALLS / 2) * s * s, out * v]);
  });
  const lies = ramp(t, from, from + 7) * (1 - ramp(t, to - 1, to + 18));
  const before = beforeOf(drain);
  const spread = Math.sqrt(lies);
  return [
    ...(flow > 0.03 ? running(room, points, 0.034 * flow, asideOf(drain)) : []),
    ...film(
      room,
      (across, down) => before(across, 0.0016, 0.012 * lies + down),
      [0.062 * spread, 0.048 * spread],
    ),
  ];
}

const SHAKEN = Array.from({ length: 34 }, (_, drop) => shapes.at({ drop }));

/** What a wet cat shakes off itself at `at`, `t` seconds into it. */
function shaking(room: Room, at: Vec3, t: number): Quad[] {
  return SHAKEN.flatMap(({ way, out, up, after, size }) => {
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
  });
}

/** Seconds a drop spilt on the floor takes to dry. */
export const DRIES = 75;
const DRIPS_EVERY = 0.9;

/** A drop on the floor: when it fell, where it lies, how far it spreads from there, and in how many seconds it is gone. */
type Drip = { fell: number; lies: Vec3; spans: number; dries: number };

const drips = new WeakMap<Stretch, readonly Drip[]>();

/** Every drop it lets fall on a walk with the mug full, worked out once for all the frames they lie there. */
function dripsOf(walk: Stretch): readonly Drip[] {
  const known = drips.get(walk);
  if (known !== undefined) return known;
  const count = Math.floor((walk.to - walk.from) / DRIPS_EVERY);
  const fallen = Array.from({ length: count }, (_, drip): Drip => {
    const fell = walk.from + (drip + 0.5) * DRIPS_EVERY;
    const drop = 1000 * Math.round(walk.from) + drip;
    const { way, size, after } = shapes.at({ drop });
    const { u, v }: InRoom = stoodAt(walk, fell);
    return {
      fell,
      lies: [u + 0.05 * Math.cos(way), 0.0013, v + 0.05 * Math.sin(way)],
      spans: 0.0052 * size,
      dries: DRIES * (0.6 + 0.4 * after),
    };
  });
  drips.set(walk, fallen);
  return fallen;
}

/** The drops it has let fall on a walk by `t` of the night, drying in the order they fell. */
const trail = (room: Room, walk: Stretch, t: number): Quad[] =>
  dripsOf(walk).flatMap(({ fell, lies, spans, dries }) => {
    const gone = (t - fell) / dries;
    if (gone <= 0 || gone >= 1) return [];
    const wide = spans * Math.sqrt(1 - gone);
    return film(room, (across, down) => plus(lies, [across, 0, down]), [
      wide,
      wide * 0.8,
    ]);
  });

/** The dryer's warm air, drawn as air is: three lines that waver. */
function blowing(
  room: Room,
  dryer: NonNullable<Fitted['dryer']>,
  t: number,
): Quad[] {
  const blows = ramp(t, BLOWS.from, BLOWS.from + 0.8);
  if (blows === 0 || t > BLOWS.to) return [];
  const before = beforeOf(dryer);
  return [-1, 0, 1].flatMap((line) => {
    const points = Array.from({ length: 6 }, (_, step): Vec3 => {
      const forth = (step / 5) * 0.064 * blows;
      const waver = 0.0035 * Math.sin(8 * t - 1.6 * step + 2 * line);
      return before(
        line * (0.007 + 0.2 * forth) + waver,
        dryer.highUp - 0.003 - 0.35 * forth,
        dryer.offWall + forth,
      );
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
type Wetting = { rim: Vec3; crown: Vec3 };

/** What it is letting out of the mug at `t` of the night, or shaking off, and the air of the dryer it stands under. */
export function splashed(
  room: Room,
  stretch: Stretch,
  { rim, crown }: Wetting,
  t: number,
): Quad[] {
  const into = t - stretch.from;
  if (stretch.does === 'fill') {
    return [
      ...filling(room, stretch.basin, into),
      ...shaking(room, crown, into - SHAKES.fill),
    ];
  }
  if (stretch.does === 'pour') {
    return [
      ...pouring(room, rim, stretch.drain, into),
      ...shaking(room, crown, into - SHAKES.pour),
    ];
  }
  return stretch.does === 'dry' ? blowing(room, stretch.dryer, into) : [];
}

/** What it has dripped on the floor of a room by `t` of the night, and that has not dried yet. */
export const dripped = (room: Room, { course }: Round, t: number): Quad[] =>
  course
    .filter(
      ({ does, from, to, brimful }) =>
        does === 'walk' && brimful > 0.5 && t > from && t < to + DRIES,
    )
    .flatMap((walk) => trail(room, walk, t));
