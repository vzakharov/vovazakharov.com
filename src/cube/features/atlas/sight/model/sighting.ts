import type { Reach, Wide } from '@/scene/shared/lib/plane';

import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Ajar,
  type Corner,
  CORNER_AT,
  type Cut,
  type Doors,
  type DoorWall,
  type GroundPose,
  type InRoom,
  isPast,
  isSameWall,
  type Pose,
  type Room,
  shutOf,
  STEPS,
  STRAIGHT,
  turnedCorner,
  type Walls,
} from '@/cube/entities/world';

import { behindLeaf, passage } from './passage';

/** How the eye sees: `across`, its field of view in radians, and `reach`, in rooms. */
export type Eyesight = Wide & Reach;

export type LineOfSight = { sees: (player: GroundPose) => boolean };

/**
 * What one look takes in of a floor's plan: the rooms it goes into, the sides of
 * them it comes to, whatever stands there, and the doors it goes through, being
 * held open.
 */
export type Sighting = {
  rooms: readonly Room[];
  sides: readonly DoorWall[];
  crossed: readonly DoorWall[];
};

/** The widest angle between two rays, in radians, however near the reach. */
const WIDEST_STEP = 0.02;

/** A square of the floor's grid, so many east and south of the eye's. */
type Square = readonly [east: number, south: number];

const keyOf = (square: Square): string => square.join('/');

/** `of`'s answers, each worked out once. */
function kept<Asked, Answer>(
  keyed: (asked: Asked) => string,
  of: (asked: Asked) => Answer,
): (asked: Asked) => Answer {
  const known = new Map<string, Answer>();
  return (asked) => {
    const key = keyed(asked);
    const answer = known.get(key) ?? of(asked);
    known.set(key, answer);
    return answer;
  };
}

/** How far along the ray from `from` on `[ex, ey]` it meets the line of the slanted wall across `corner`, `from` being in that wall's room's frame. */
function runTo(corner: Corner, from: InRoom, [ex, ey]: Square): number {
  const at = CORNER_AT[corner];
  const [east, south] = [1 - 2 * at.u, 1 - 2 * at.v];
  const off = east * (from.u - at.u) + south * (from.v - at.v);
  return (1 / 2 - off) / (east * ex + south * ey);
}

/**
 * What an eye at `pose` sees of its floor's plan, as rays across its field of
 * view, along the floor, out to its reach: each ray takes in every room it
 * crosses, and every side of one it comes to, and stops at the first shut wall.
 * So a side counts as looked at only where a line of sight reaches it, and the
 * far one of a room glimpsed through a doorway stays unknown until something
 * looks at it. A slanted wall stops a ray too, and to look at one is to look at
 * both the sides it joins; where a half of a wall is gone, a ray goes on
 * through, into whichever room has the floor there.
 * The door the body holds open `through` into the room behind it lets
 * through the rays that clear its frame and its leaf, as `passage` has it.
 */
export function sighted(
  walls: Walls & Doors,
  pose: Pose,
  { across, reach }: Eyesight,
  through: Ajar | null,
): Sighting & LineOfSight {
  const { n, x, y, u, v, yaw } = pose;
  const { slants = STRAIGHT } = walls;
  const rooms = new Map<string, Room>();
  const sides = new Map<string, DoorWall>();
  const crossed = new Map<string, DoorWall>();

  const cellAt = ([east, south]: Square) => ({
    n,
    x: x + BigInt(east),
    y: y + BigInt(south),
  });
  const cutsIn = kept(keyOf, (square: Square): readonly Cut[] =>
    slants.cutsOf(cellAt(square)),
  );
  /** Whether each half of a wall, by its key, is there. */
  const halvesOf = kept(
    ([key]: readonly [string, DoorWall]) => key,
    ([, wall]) => [slants.stands(wall, 0), slants.stands(wall, 1)] as const,
  );
  /** Takes in the room whose floor a line of sight comes to at `at` in `square`. */
  const take = (square: Square, at: InRoom): void => {
    const past = cutsIn(square).find(({ corner }) => isPast(at, corner));
    const [east, south] = square;
    const off = past === undefined ? null : CORNER_AT[past.corner];
    const own =
      off === null
        ? square
        : ([east + 2 * off.u - 1, south + 2 * off.v - 1] as const);
    rooms.set(keyOf(own), cellAt(own));
  };
  /** The wall on `side` of `square`, and the key it is held by. */
  const wallOn = (
    [east, south]: Square,
    side: Corner,
  ): readonly [string, DoorWall] => {
    const [dx, dy] = STEPS[side];
    const from = [east + Math.min(dx, 0), south + Math.min(dy, 0)] as const;
    const isEast = dx !== 0;
    return [
      `${keyOf(from)}/${String(isEast)}`,
      { ...cellAt(from), isEast },
    ] as const;
  };
  take([0, 0], pose);

  /** Walks one ray room by room, its run measured in room sides. */
  const cast = (angle: number, target?: number): boolean => {
    const limit = target ?? reach;
    const ex = Math.cos(angle);
    const ey = Math.sin(angle);
    const perX = ex === 0 ? Infinity : 1 / Math.abs(ex);
    const perY = ey === 0 ? Infinity : 1 / Math.abs(ey);
    let nextX = ex === 0 ? Infinity : (ex > 0 ? 1 - u : u) * perX;
    let nextY = ey === 0 ? Infinity : (ey > 0 ? 1 - v : v) * perY;
    let dx = 0;
    let dy = 0;
    let entered = 0;
    for (;;) {
      const run = entered;
      const square = [dx, dy] as const;
      const crossesX = nextX < nextY;
      const next = crossesX ? nextX : nextY;
      const here = { u: u - dx, v: v - dy };
      const [met] = cutsIn(square)
        .map(({ corner }) => ({ corner, at: runTo(corner, here, [ex, ey]) }))
        .filter(({ at }) => at > run && at < next)
        .toSorted((one, other) => one.at - other.at);
      if ((met?.at ?? next) > limit) return true;
      if (met !== undefined) {
        if (target === undefined) {
          for (const quarters of [0, 1]) {
            sides.set(...wallOn(square, turnedCorner(met.corner, quarters)));
          }
        }
        return false;
      }
      const side = crossesX ? (ex > 0 ? 0 : 2) : ey > 0 ? 1 : 3;
      const [key, wall] = wallOn(square, side);
      if (target === undefined) sides.set(key, wall);
      const at = { u: here.u + ex * next, v: here.v + ey * next };
      const along = crossesX ? at.v : at.u;
      let fate: ReturnType<typeof passage> = 'through';
      if (through !== null && isSameWall(wall, through)) {
        const slope = crossesX ? ey / ex : ex / ey;
        const secant = 1 / (crossesX ? ex : ey);
        fate = passage(through, { along, slope, run: next, secant }, target);
        if (fate !== 'short' && target === undefined) crossed.set(key, wall);
      } else if (shutOf(walls, wall) !== null) {
        const [near, far] = halvesOf([key, wall]);
        if (along < 1 / 2 ? near : far) return false;
      }
      if (fate === 'short') return false;
      const [stepX, stepY] = STEPS[side];
      dx += stepX;
      dy += stepY;
      if (crossesX) nextX += perX;
      else nextY += perY;
      entered = next;
      if (target === undefined)
        take([dx, dy], { u: at.u - stepX, v: at.v - stepY });
      if (fate === 'past') return false;
    }
  };

  const rays = Math.max(
    1,
    Math.ceil(across / Math.min(WIDEST_STEP, 0.5 / reach)),
  );
  for (let i = 0; i <= rays; i++) cast(yaw - across / 2 + (across * i) / rays);
  // A doorway can reveal a room while hiding its occupant. Only the rays
  // cast across the view may add to the chart.
  const sees: LineOfSight['sees'] = (player) => {
    if (player.n !== n) return false;
    const dx = Number(player.x - x) + (player.u - u);
    const dy = Number(player.y - y) + (player.v - v);
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return true;
    if (distance > reach) return false;
    const angle = Math.atan2(dy, dx);
    if (Math.abs(shortTurn(angle - yaw)) > across / 2) return false;
    if (through !== null && behindLeaf(through, pose, dx, dy)) return false;
    return cast(angle, distance);
  };
  return {
    rooms: [...rooms.values()],
    sides: [...sides.values()],
    crossed: [...crossed.values()],
    sees,
  };
}
