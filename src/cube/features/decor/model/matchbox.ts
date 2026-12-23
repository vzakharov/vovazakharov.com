import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Furnishing, Thing } from '@/cube/shared/lib/thing';
import {
  type Lying,
  MATCHBOX,
  type Quad,
  type Setting,
  type Vec3,
} from '@/cube/entities/world';

import { type Bounds, boundsOf, overlap } from './clear';
import { stoodIn } from './furnish';

/**
 * What a matchbox is left on: where goods are stored and where somebody
 * worked, sat or slept. A locker, a wardrobe and a bookshelf are out because
 * their tops are above the eye and their insides are painted on.
 */
const LEFT_ON: ReadonlySet<Thing> = new Set<Thing>([
  'crate',
  'cardboard-box',
  'barrel',
  'desk',
  'filing-cabinet',
  'copier',
  'lab-bench',
  'tv',
  'bench',
  'mattress',
]);

/**
 * How many rooms are asked before one may hold a matchbox. A room whose
 * things offer no place for it stays without, so two are 60 rooms apart on a
 * floor of stores or desks and 160 on a common one: five minutes' walk or a
 * quarter of an hour's, at five seconds a room, for the single match in each.
 */
export const ONE_ROOM_IN = 50;

/** How many spots are tried before the room goes without. */
const TRIES = 8;

/** The highest top a standing eye looks down on. */
const HIGHEST = 1.4 / ROOM_METRES;

/** How far what is stuck flat on a top stands proud of it. */
const STUCK_ON = 0.004 / ROOM_METRES;

/** How far over what it lies on a matchbox is drawn, clear of depth fighting. */
const LIFT = 0.0005 / ROOM_METRES;

const unitRoll = roll.uniform(0, 1);

const Rolls = roll.struct({
  matchbox: roll.struct({
    here: unitRoll,
    spot: roll.over(
      roll.key({ t: roll.int }),
      roll.struct({
        top: unitRoll,
        across: unitRoll,
        along: unitRoll,
        yaw: roll.uniform(0, 2 * Math.PI),
      }),
    ),
  }),
});

type Top = { quad: Quad; thing: readonly Quad[] };

/** Whether `[x, z]` is over the flat, convex `quad`. */
function isOver({ corners }: Quad, [x, , z]: Vec3): boolean {
  const turns = corners.map((from, i) => {
    const to = corners[(i + 1) % 4] ?? from;
    return (
      (to[0] - from[0]) * (z - from[2]) - (to[2] - from[2]) * (x - from[0])
    );
  });
  return turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0);
}

/** The point `s` of the way along `quad`'s first edge and `t` along its next. */
function pointOn({ corners }: Quad, s: number, t: number): Vec3 {
  const [a, b, c, d] = corners;
  const at = (axis: 0 | 1 | 2) =>
    (a[axis] * (1 - s) + b[axis] * s) * (1 - t) +
    (d[axis] * (1 - s) + c[axis] * s) * t;
  return [at(0), at(1), at(2)];
}

/** The corners of a matchbox's underside, its middle at `at`. */
function underside([x, y, z]: Vec3, yaw: number): Vec3[] {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([along = 0, across = 0]) => {
    const [l, w] = [(along * MATCHBOX.long) / 2, (across * MATCHBOX.wide) / 2];
    return [x + l * cos - w * sin, y, z + l * sin + w * cos];
  });
}

/** How high a matchbox at `at` on `top` lies, or null where it would overhang or stand in something. */
function restsAt({ quad, thing }: Top, at: Vec3, yaw: number): number | null {
  const feet = underside(at, yaw);
  if (!feet.every((foot) => isOver(quad, foot))) return null;
  const [xs, zs] = [feet.map((foot) => foot[0]), feet.map((foot) => foot[2])];
  // Everything over the box too, so that it lies in plain sight from above.
  const over: Bounds = {
    least: [Math.min(...xs), at[1] + 1e-9, Math.min(...zs)],
    most: [Math.max(...xs), Infinity, Math.max(...zs)],
  };
  const above = thing
    .map((other) => boundsOf([other]))
    .filter((bounds) => overlap(bounds, over, 1e-9))
    .map(({ most }) => most[1]);
  const highest = Math.max(at[1], ...above);
  return highest - at[1] > STUCK_ON ? null : highest + LIFT;
}

/**
 * The matchbox lying in `setting`'s room, stood with `decor` as `furnish`
 * stands it; null in nearly every room. It is the room's own: whether it has
 * been taken is the world's to know. The same setting gives the same answer
 * on a page and on the server.
 */
export function matchboxIn(
  setting: Setting,
  decor: readonly Furnishing[],
): Lying | null {
  const { matchbox } = rollWith(Rolls, pathHash(String(setting.grain)));
  if (matchbox.here * ONE_ROOM_IN >= 1) return null;
  const tops: Top[] = stoodIn(setting, decor)
    .filter(({ thing }) => LEFT_ON.has(thing))
    .flatMap(({ quads }) =>
      quads
        .filter(
          ({ normal, corners }) =>
            normal[1] > 0.999 && corners[0][1] <= HIGHEST,
        )
        .map((quad) => ({ quad, thing: quads }))
        .filter(({ quad }) => {
          const { least, most } = boundsOf([quad]);
          return (
            Math.min(most[0] - least[0], most[2] - least[2]) > MATCHBOX.wide
          );
        }),
    );
  for (let t = 0; t < TRIES; t += 1) {
    const spot = matchbox.spot.at({ t });
    const top = tops[Math.floor(spot.top * tops.length)];
    if (top === undefined) return null;
    const at = pointOn(top.quad, spot.across, spot.along);
    const y = restsAt(top, at, spot.yaw);
    if (y !== null) {
      return {
        ...pick(setting, 'room'),
        ...pick(spot, 'yaw'),
        at: [at[0], y, at[2]],
      };
    }
  }
  return null;
}
