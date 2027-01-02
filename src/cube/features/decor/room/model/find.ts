import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { MATCHBOX_HOLDS } from '@/cube/shared/backend-protocol';
import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Furnishing } from '@/cube/shared/lib/thing';
import {
  CORNERS,
  type Find,
  fromHole,
  type Heading,
  HOLE_SIDE,
  isPast,
  type Located,
  MATCHBOX,
  type Quad,
  type Setting,
  type Vec3,
  type WithQuads,
} from '@/cube/entities/world';

import { boundsOf, boxed, INSIDE, overlap } from '../../place';
import { type Stood, stoodIn } from './furnish';

/**
 * What a find is left on: where goods are stored, where somebody worked, sat
 * or slept, and what stands by a wall with a top to put things on. A locker, a
 * wardrobe and a bookshelf are out because their tops are above the eye and
 * their insides are painted on.
 */
export const LEFT_ON = new Set<Stood['thing']>([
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
  'sofa',
  'armchair',
  'bed',
  'office-chair',
  'chair-stack',
  'radiator',
  'cable-reel',
  'staircase',
  'sinks',
]);

/**
 * How many rooms there are to one with a find in it, on every floor, but for
 * those with more `luck`. A find is
 * small enough to be missed more often than seen, so few of them are taken.
 */
export const ONE_ROOM_IN = 16;

/**
 * What share of finds are matchboxes where a thing has a place for one. A
 * matchbox is never left on the floor: a find that comes to lie there is a
 * match by itself.
 */
const BOXES = 0.35;

/** How many spots are tried on a room's things, and then on its floor. */
export const SPOTS_TRIED = 8;

/** The highest top a standing eye looks down on. */
const HIGHEST = 1.4 / ROOM_METRES;

/** How far what is stuck flat on a top stands proud of it. */
const STUCK_ON = 0.004 / ROOM_METRES;

/** How far over what it lies on a thing is drawn, clear of depth fighting. */
const LIFT = 0.0005 / ROOM_METRES;

/** How far off the walls the floor for one ends: its striking sides stand proud of it. */
const OFF_WALLS = 0.001 / ROOM_METRES;

const unitRoll = roll.uniform(0, 1);

/** Whether what one in `oneIn` rooms has is in this one, by its roll `here`. */
export const isThere = (
  here: number,
  oneIn: number,
  { luck }: Setting,
): boolean => here * oneIn < luck;

/** A room's spots for a thing, in the order they are tried: which of its tops, where on it, and which way. */
export const SPOTS = roll.over(
  roll.key({ t: roll.int }),
  roll.struct({
    top: unitRoll,
    across: unitRoll,
    along: unitRoll,
    yaw: roll.uniform(0, 2 * Math.PI),
  }),
);

const Rolls = roll.struct({
  matchbox: roll.struct({
    here: unitRoll,
    kind: unitRoll,
    count: unitRoll,
    spot: SPOTS,
  }),
});

/** What a small thing may lie on, and all that may stand over it there. */
export type Top = { quad: Quad; thing: readonly Quad[] };

/** A room's floor, all but wall face to wall face, under `over`. */
export function floorUnder({ room }: Setting, over: readonly Quad[]): Top {
  const from = INSIDE.least[0] + OFF_WALLS;
  const to = INSIDE.most[0] - OFF_WALLS;
  const corners: Quad['corners'] = [
    [from, 0, from],
    [from, 0, to],
    [to, 0, to],
    [to, 0, from],
  ];
  const quad: Quad = {
    corners,
    normal: [0, 1, 0],
    room,
    surface: 'paper',
    paint: 0,
  };
  return { quad, thing: over };
}

/** How far from the hole and from a slanted wall a thing on the floor lies: a step. */
const STEP_OFF = 0.06;

/** Whether `[x, z]` is a step from `setting`'s hole, and on this side of its slanted walls; nowhere by a track. */
export const isBareFloor = (
  { hole, cuts, isByTrack }: Setting,
  [u, , v]: Vec3,
): boolean =>
  !isByTrack &&
  (hole === null || fromHole({ u, v }, hole) > HOLE_SIDE / 2 + STEP_OFF) &&
  !CORNERS.some((corner) => cuts[corner] && isPast({ u, v }, corner, STEP_OFF));

/** Whether `[x, z]` is over the flat, convex `quad`. */
export function isOver({ corners }: Quad, [x, , z]: Vec3): boolean {
  const turns = corners.map((from, i) => {
    const to = corners[(i + 1) % 4] ?? from;
    return (
      (to[0] - from[0]) * (z - from[2]) - (to[2] - from[2]) * (x - from[0])
    );
  });
  return turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0);
}

/** The point `s` of the way along `quad`'s first edge and `t` along its next. */
export function pointOn({ corners }: Quad, s: number, t: number): Vec3 {
  const [a, b, c, d] = corners;
  const at = (axis: 0 | 1 | 2) =>
    (a[axis] * (1 - s) + b[axis] * s) * (1 - t) +
    (d[axis] * (1 - s) + c[axis] * s) * t;
  return [at(0), at(1), at(2)];
}

/** How long and how wide a thing that lies on a top is. */
export type Footprint = Record<'long' | 'wide', number>;

/** The corners of the underside of a thing of `size`, its middle at `at`. */
function underside(
  { long, wide }: Footprint,
  [x, y, z]: Vec3,
  yaw: number,
): Vec3[] {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([along = 0, across = 0]) => {
    const [l, w] = [(along * long) / 2, (across * wide) / 2];
    return [x + l * cos - w * sin, y, z + l * sin + w * cos];
  });
}

/** A thing of `size` laid on `top` at `at`, clear of it, or null where it would overhang or stand in something. */
export function laidOn(
  { quad, thing }: Top,
  size: Footprint,
  at: Vec3,
  yaw: number,
): (Located & Heading) | null {
  const feet = underside(size, at, yaw);
  if (!feet.every((foot) => isOver(quad, foot))) return null;
  const [xs, zs] = [feet.map((foot) => foot[0]), feet.map((foot) => foot[2])];
  // Everything over the thing too, so that it lies in plain sight from above.
  const over = boxed(
    [Math.min(...xs), at[1] + 1e-9, Math.min(...zs)],
    [Math.max(...xs), Infinity, Math.max(...zs)],
  );
  const above = thing
    .map((other) => boundsOf([other]))
    .filter((bounds) => overlap(bounds, over, 1e-9))
    .map(({ most }) => most[1]);
  const highest = Math.max(at[1], ...above);
  return highest - at[1] > STUCK_ON
    ? null
    : { at: [at[0], highest + LIFT, at[2]], yaw };
}

/** The tops of a thing built of `quads` that a standing eye looks down on, all wider than `narrowest`. */
export const topsUp = ({ quads }: WithQuads, narrowest: number): Top[] =>
  quads
    .filter(
      ({ normal, corners }) => normal[1] > 0.999 && corners[0][1] <= HIGHEST,
    )
    .map((quad) => ({ quad, thing: quads }))
    .filter(({ quad }) => {
      const { least, most } = boundsOf([quad]);
      return Math.min(most[0] - least[0], most[2] - least[2]) > narrowest;
    });

/** The tops of `things` that a find may be left on. */
export const topsOf = (things: readonly Stood[]): Top[] =>
  things
    .filter(({ thing }) => LEFT_ON.has(thing))
    .flatMap((thing) => topsUp(thing, MATCHBOX.wide));

/**
 * The find rolled for `setting`'s room, stood with `decor` as `furnish`
 * stands it, on one of the things in it or, where none has a place for it, on
 * the floor; null in nearly every room. It is the room's own: whether it has
 * been taken is the world's to know. The same setting gives the same answer
 * on a page and on the server.
 */
export function findIn(
  setting: Setting,
  decor: readonly Furnishing[],
): Find | null {
  const { matchbox } = rollWith(Rolls, pathHash(String(setting.grain)));
  if (!isThere(matchbox.here, ONE_ROOM_IN, setting)) return null;
  const things = stoodIn(setting, decor);
  const tops = topsOf(things);
  const floor = floorUnder(
    setting,
    things.flatMap(({ quads }) => quads),
  );
  for (let t = 0; t < 2 * SPOTS_TRIED; t += 1) {
    const spot = matchbox.spot.at({ t });
    const isOnThing = t < SPOTS_TRIED && tops.length > 0;
    const top = isOnThing
      ? (tops[Math.floor(spot.top * tops.length)] ?? floor)
      : floor;
    const at = pointOn(top.quad, spot.across, spot.along);
    if (!isOnThing && !isBareFloor(setting, at)) continue;
    const place = laidOn(top, MATCHBOX, at, spot.yaw);
    if (place === null) continue;
    const isBox = isOnThing && matchbox.kind < BOXES;
    return {
      ...pick(setting, 'room'),
      ...place,
      as: isBox ? 'matchbox' : 'matches',
      // Squared, so that few matches are likelier than many.
      matches: isBox ? 1 + Math.floor(MATCHBOX_HOLDS * matchbox.count ** 2) : 1,
    };
  }
  return null;
}
