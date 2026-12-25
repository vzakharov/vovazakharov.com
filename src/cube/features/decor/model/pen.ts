import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Furnishing } from '@/cube/shared/lib/thing';
import { themeOf } from '@/cube/entities/theme';
import {
  BALLPOINT_BLUE,
  type Find,
  inkOf,
  lyingAt,
  type LyingPen,
  matchboxQuads,
  PEN_SIZE,
  type Setting,
} from '@/cube/entities/world';

import {
  BOXES,
  ONE_ROOM_IN,
  pointOn,
  restsAt,
  SPOTS,
  SPOTS_TRIED,
  type Stood,
  type Top,
  topsOf,
} from './find';
import { stoodIn } from './furnish';
import { acrossFloor, placeOn } from './welcome';

/** What somebody sat at to write: where a room has one, its pen lies on that. */
const WRITTEN_AT = new Set<Stood>(['desk', 'lab-bench']);

const Rolls = roll.struct({
  pen: roll.struct({
    here: roll.uniform(0, 1),
    hue: roll.uniform(0, 360),
    depth: roll.uniform(0, 1),
    spot: SPOTS,
  }),
});

/** How far the first pen lies from square to the matchbox beside it, in radians: put down, not laid out. */
const ASKEW = 0.5;

/** `top` with `find` on it, which nothing else may lie on or under. */
const occupied = (find: Find | null, { quad, thing }: Top): Top =>
  find === null
    ? { quad, thing }
    : {
        quad,
        thing: [
          ...thing,
          // As a matchbox even where it is a match, which takes up less.
          ...matchboxQuads(lyingAt(find), 1, find.room, {
            paper: 0,
            prints: [],
          }),
        ],
      };

/** The tops a pen may lie on in `setting`'s room. */
function penTops(setting: Setting, decor: readonly Furnishing[]): Top[] {
  const things = stoodIn(setting, decor);
  const written = topsOf(things.filter(({ thing }) => WRITTEN_AT.has(thing)));
  return written.length > 0 ? written : topsOf(things);
}

/** Each player's first pen, as near `welcome`, the matchbox they are given, as it lies clear of it. */
function firstPen(welcome: Find, tops: readonly Top[]): LyingPen | null {
  const { room, at: near } = welcome;
  const [place] = tops
    .flatMap((top) => placeOn(top, PEN_SIZE, near, ASKEW) ?? [])
    .toSorted((a, b) => acrossFloor(a.at, near) - acrossFloor(b.at, near));
  return place === undefined
    ? null
    : { room, ...place, ink: BALLPOINT_BLUE, isWelcome: true };
}

/**
 * The pen lying in `setting`'s room, stood with `decor`, its floor's own unless
 * given, beside `find`, what else lies there for the taking: the first of each
 * player where that is their welcome, and elsewhere one rolled for the room,
 * about as often as a matchbox is; null in nearly every room. A pen is never on
 * the floor, and its ink is the room's own. Whether it has been taken is the
 * world's to know.
 */
export function penIn(
  setting: Setting,
  find: Find | null,
  decor: readonly Furnishing[] = themeOf(setting.room.n).decor,
): LyingPen | null {
  const { pen } = rollWith(Rolls, pathHash(String(setting.grain)));
  const isFirst = find?.isWelcome === true;
  if (!isFirst && pen.here * ONE_ROOM_IN >= BOXES) return null;
  const tops = penTops(setting, decor).map((top) => occupied(find, top));
  if (isFirst) return firstPen(find, tops);
  for (let t = 0; t < SPOTS_TRIED; t += 1) {
    const spot = pen.spot.at({ t });
    const top = tops[Math.floor(spot.top * tops.length)];
    if (top === undefined) return null;
    const at = pointOn(top.quad, spot.across, spot.along);
    const y = restsAt(top, PEN_SIZE, at, spot.yaw);
    if (y === null) continue;
    return {
      ...pick(setting, 'room'),
      ...pick(spot, 'yaw'),
      at: [at[0], y, at[2]],
      ink: inkOf(pen.hue, pen.depth),
    };
  }
  return null;
}
