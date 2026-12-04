import type { Reach, Wide } from '@/scene/shared/lib/plane';

import {
  type Ajar,
  type Doors,
  type DoorWall,
  isPortal,
  isSameWall,
  type Pose,
  type Room,
  shutOf,
  type Walls,
} from '@/cube/entities/world';

import { passage } from './passage';

/** How the eye sees: `across`, its field of view in radians, and `reach`, in rooms. */
export type Eyesight = Wide & Reach;

/** What one look takes in of a floor's plan: the rooms crossed and the shut walls met. */
export type Sighting = {
  rooms: readonly Room[];
  walls: readonly DoorWall[];
};

/** The widest angle between two rays, in radians, however near the reach. */
const WIDEST_STEP = 0.02;

/**
 * What an eye at `pose` sees of its floor's plan, as rays across its field of
 * view, along the floor, out to its reach: each ray takes in every room it
 * crosses and stops at the first shut wall, which it takes in too. So a wall
 * counts as seen only where a line of sight reaches it, and the far side of a
 * room glimpsed through a doorway stays unknown until something looks at it.
 * The door the body holds `opened` lets through the rays that clear its frame
 * and its leaf, as `passage` has it — unless it is a portal, whose doorway
 * shows another floor's room rather than the one behind it.
 */
export function sighted(
  walls: Walls & Doors,
  { n, x, y, u, v, yaw }: Pose,
  { across, reach }: Eyesight,
  opened: Ajar | null,
): Sighting {
  const through = opened !== null && !isPortal(opened) ? opened : null;
  const rooms = new Map<string, Room>();
  const met = new Map<string, DoorWall>();
  const take = (dx: number, dy: number): void => {
    rooms.set(`${String(dx)}/${String(dy)}`, {
      n,
      x: x + BigInt(dx),
      y: y + BigInt(dy),
    });
  };
  take(0, 0);

  /** Walks one ray room by room, its run measured in room sides. */
  const cast = (angle: number): void => {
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
      if ((crossesX ? nextX : nextY) > reach) return;
      const wall: DoorWall = crossesX
        ? {
            n,
            x: x + BigInt(stepX > 0 ? dx : dx - 1),
            y: y + BigInt(dy),
            isEast: true,
          }
        : {
            n,
            x: x + BigInt(dx),
            y: y + BigInt(stepY > 0 ? dy : dy - 1),
            isEast: false,
          };
      let fate: ReturnType<typeof passage> = 'through';
      if (shutOf(walls, wall) !== null) {
        met.set(
          `${String(wall.x)}/${String(wall.y)}/${String(wall.isEast)}`,
          wall,
        );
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
              )
            : 'short';
        if (fate === 'short') return;
      }
      if (crossesX) {
        dx += stepX;
        nextX += perX;
      } else {
        dy += stepY;
        nextY += perY;
      }
      take(dx, dy);
      if (fate === 'past') return;
    }
  };

  const rays = Math.max(
    1,
    Math.ceil(across / Math.min(WIDEST_STEP, 0.5 / reach)),
  );
  for (let i = 0; i <= rays; i++) cast(yaw - across / 2 + (across * i) / rays);
  return { rooms: [...rooms.values()], walls: [...met.values()] };
}
