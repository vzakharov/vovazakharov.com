import { pick } from '@/kernel/shared/lib/collections';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Furnishing } from '@/cube/shared/lib/thing';
import {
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
  type Top,
  topsOf,
} from './find';
import { type Stood, stoodIn } from './furnish';

/** What somebody works at with a pen in hand, and so the only things one is left on. */
const WRITTEN_AT = new Set<Stood['thing']>(['desk', 'lab-bench']);

const Rolls = roll.struct({
  pen: roll.struct({
    here: roll.uniform(0, 1),
    hue: roll.uniform(0, 360),
    depth: roll.uniform(0, 1),
    spot: SPOTS,
  }),
});

/** `top` with `find` on it, which nothing else may lie on or under. */
const occupied = (find: Find | null, top: Top): Top =>
  find === null
    ? top
    : {
        ...top,
        thing: [
          ...top.thing,
          // As a matchbox even where it is a match, which takes up less.
          ...matchboxQuads(lyingAt(find), 1, find.room, {
            paper: 0,
            prints: [],
          }),
        ],
      };

/**
 * The desks and lab benches of `setting`'s room, stood with `decor`, each as
 * the tops of it a pen may lie on beside `find`, what else lies in the room for
 * the taking.
 */
export const desksIn = (
  setting: Setting,
  find: Find | null,
  decor: readonly Furnishing[],
): Top[][] =>
  stoodIn(setting, decor)
    .filter(({ thing }) => WRITTEN_AT.has(thing))
    .map((desk) => topsOf([desk]).map((top) => occupied(find, top)));

/**
 * The pen rolled for `setting`'s room, stood with `decor`, beside `find`: about
 * as often as a matchbox is, where the room has a desk or a lab bench for it to
 * lie on; null in nearly every room. Its ink is the room's own. Whether it has
 * been taken is the world's to know.
 */
export function penIn(
  setting: Setting,
  find: Find | null,
  decor: readonly Furnishing[],
): LyingPen | null {
  const { pen } = rollWith(Rolls, pathHash(String(setting.grain)));
  if (pen.here * ONE_ROOM_IN >= BOXES) return null;
  const tops = desksIn(setting, find, decor).flat();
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
