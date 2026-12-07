import type { WithTilt } from '@/scene/shared/lib/plane';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { METRE } from '@/cube/shared/lib/room-shape';
import { scaled as times, type Vec3 } from '@/cube/shared/lib/vec';

import { DOORWAY_HEAD, type Facing, fromOtherSide, LEAF_HALF } from './door';
import { wallsAround } from './doorway';
import { walledRooms } from './geometry';
import type { RolledMaze } from './maze';
import { planted } from './planted';
import { portalAt } from './portals';
import { face, minus, plus, type Quad, UP } from './quad';
import type { View } from './rooms';
import { solid, wallFrame } from './wall-frame';

/** A plaque's sizes in metres, hung by two cords from a doorway's head. */
const PLAQUE = {
  wide: 0.4,
  tall: 0.15,
  /** How far below the head the plank's top hangs. */
  drop: 0.1,
  /** How far apart the cords are tied, on the head and on the plank. */
  spread: 0.28,
  /** A cord's thickness. */
  cord: 0.005,
  /** The furthest a plank hangs askew, in radians. */
  askew: 0.12,
} as const;

const CORD = 0x8a_7a_5a;

/** How askew a plank hangs at one deviation of its roll, in radians. */
const TILT = 0.05;

const Looks = roll.struct({
  plaque: roll.over(
    roll.key({ n: roll.int, x: roll.big, y: roll.big }),
    roll.over(
      roll.key(['east', 'south']),
      roll.struct({
        hand: roll.pick(2 ** 20),
        tilt: roll.over(roll.key(['west', 'east']), roll.normal()),
      }),
    ),
  ),
});

const looks = rollWith(Looks, pathHash(planted.seed));

/**
 * One face of a shut portal's plaque, hung in the doorway of `wall` facing
 * into the room `toward` it: turned `tilt` radians off level, its scrawl in
 * the `hand` its portal rolled, one hand for both faces. It hangs inside the
 * shut leaf's thickness, so only a door opened shows it: a closed portal looks
 * like any door, and a shut one, opened, leads into the room behind it.
 */
export type Plaque = Facing & WithTilt & { hand: number };

export function plaqueOf(wall: Facing): Plaque {
  const { n, x, y, isEast, toward } = wall;
  const { hand, tilt: tilts } = looks.plaque
    .at({ n, x, y })
    .at(isEast ? 'east' : 'south');
  const deviation = tilts.at(toward === 1 ? 'east' : 'west');
  const { askew } = PLAQUE;
  const tilt = Math.max(-askew, Math.min(askew, deviation * TILT));
  return { n, x, y, isEast, toward, tilt, hand };
}

/**
 * Every plaque face a shut portal among the rooms whose walls `view` draws
 * could hang: one facing into each such room off each portal in its walls.
 */
export const plaquesSeen = (rolled: RolledMaze, view: View): Plaque[] =>
  walledRooms(view).flatMap((room) =>
    wallsAround(room)
      .filter((wall) => portalAt(rolled, wall) !== null)
      .map((wall) => plaqueOf(fromOtherSide(wall))),
  );

/**
 * `plaque` in the frame of the room it hangs in: the plank as one face, its
 * first corner the bottom left as a reader facing it sees it, then bottom
 * right, top right and top left; and its two cords.
 */
export function plaqueQuads(plaque: Plaque): { plank: Quad; cords: Quad[] } {
  const { n, x, y, isEast, toward, tilt } = plaque;
  const { run, at, own } = wallFrame(plaque);
  // Rightward for a reader in the room, so (right, up) faces them.
  const right = run(isEast ? -toward : toward, 0, 0);
  const out = run(0, toward, 0);
  // Halfway into the shut leaf, so its two faces hang back to back inside it.
  const across = (toward * LEAF_HALF) / 2;
  const head = at(DOORWAY_CUT.middle, across, DOORWAY_HEAD);
  const top = minus(head, times(UP, PLAQUE.drop * METRE));
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const along = plus(times(right, cos), times(UP, sin));
  const upward = plus(times(right, -sin), times(UP, cos));
  const [wide, tall] = [PLAQUE.wide * METRE, PLAQUE.tall * METRE];
  const corner = minus(minus(top, times(along, wide / 2)), times(upward, tall));
  const plank = face(
    corner,
    times(along, wide),
    times(upward, tall),
    { n, x, y },
    'paper',
  );
  const half = (PLAQUE.spread * METRE) / 2;
  const thick = PLAQUE.cord * METRE;
  const cords = [-1, 1].flatMap((side) => {
    const tied = plus(top, times(along, side * half));
    const hung = plus(head, times(right, side * half));
    const from: Vec3 = minus(tied, times(right, thick / 2));
    return solid(
      from,
      [minus(hung, tied), times(right, thick), times(out, thick)],
      'fabric',
      CORD,
    );
  });
  const [owned, ...tied] = own([plank, ...cords]);
  if (owned === undefined) throw new Error('A plaque lost its plank');
  return { plank: owned, cords: tied };
}
