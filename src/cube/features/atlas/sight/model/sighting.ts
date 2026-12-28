import type { Reach, Wide } from '@/scene/shared/lib/plane';

import { shortTurn } from '@/cube/shared/lib/turn';
import {
  type Ajar,
  type Doors,
  type DoorWall,
  type GroundPose,
  isSameWall,
  type Pose,
  type Room,
  shutOf,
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

/**
 * What an eye at `pose` sees of its floor's plan, as rays across its field of
 * view, along the floor, out to its reach: each ray takes in every room it
 * crosses, and every side of one it comes to, and stops at the first shut wall.
 * So a side counts as looked at only where a line of sight reaches it, and the
 * far one of a room glimpsed through a doorway stays unknown until something
 * looks at it.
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
  const rooms = new Map<string, Room>();
  const sides = new Map<string, DoorWall>();
  const crossed = new Map<string, DoorWall>();
  const take = (dx: number, dy: number): void => {
    rooms.set(`${String(dx)}/${String(dy)}`, {
      n,
      x: x + BigInt(dx),
      y: y + BigInt(dy),
    });
  };
  take(0, 0);

  /** Walks one ray room by room, its run measured in room sides. */
  const cast = (angle: number, target?: number): boolean => {
    const limit = target ?? reach;
    const ex = Math.cos(angle);
    const ey = Math.sin(angle);
    const stepX = ex > 0 ? 1 : -1;
    const stepY = ey > 0 ? 1 : -1;
    const perX = ex === 0 ? Infinity : 1 / Math.abs(ex);
    const perY = ey === 0 ? Infinity : 1 / Math.abs(ey);
    let nextX = ex === 0 ? Infinity : (ex > 0 ? 1 - u : u) * perX;
    let nextY = ey === 0 ? Infinity : (ey > 0 ? 1 - v : v) * perY;
    let dx = 0;
    let dy = 0;
    for (;;) {
      const crossesX = nextX < nextY;
      if ((crossesX ? nextX : nextY) > limit) return true;
      const [east, south] = crossesX
        ? [stepX > 0 ? dx : dx - 1, dy]
        : [dx, stepY > 0 ? dy : dy - 1];
      const wall: DoorWall = {
        n,
        x: x + BigInt(east),
        y: y + BigInt(south),
        isEast: crossesX,
      };
      const key = `${String(east)}/${String(south)}/${String(crossesX)}`;
      if (target === undefined) sides.set(key, wall);
      let fate: ReturnType<typeof passage> = 'through';
      if (shutOf(walls, wall) !== null) {
        fate =
          through !== null && isSameWall(wall, through)
            ? passage(
                through,
                crossesX
                  ? {
                      along: v + ey * nextX - dy,
                      slope: ey / ex,
                      run: nextX,
                      secant: 1 / ex,
                    }
                  : {
                      along: u + ex * nextY - dx,
                      slope: ex / ey,
                      run: nextY,
                      secant: 1 / ey,
                    },
                target,
              )
            : 'short';
        if (fate === 'short') return false;
        if (target === undefined) crossed.set(key, wall);
      }
      if (crossesX) {
        dx += stepX;
        nextX += perX;
      } else {
        dy += stepY;
        nextY += perY;
      }
      if (target === undefined) take(dx, dy);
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
