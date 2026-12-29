import { sidesBy } from '@/cube/shared/lib/sides';
import type { WallsAround } from '@/cube/entities/theme';
import {
  type DoorWall,
  type Half,
  type Laid,
  opens,
  type Room,
  roomAcross,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

/** The room `east` and `south` rooms from `room`, on its floor or off it. */
export const roomBy = (
  { n, x, y }: Room,
  east: number,
  south: number,
): Room => ({ n, x: x + BigInt(east), y: y + BigInt(south) });

/** Where walls stand in the nine rooms about `room`, its own in the middle. */
export function wallsAbout(room: Room, walls: Laid): WallsAround {
  const { cutsOf, stands } = walls.slants;
  const [east, south] = STEPS;
  const isWall = (wall: DoorWall, half: Half): boolean =>
    !opens(walls, wall, wall.isEast ? east : south) && stands(wall, half);
  return {
    standsEast: (by, down, half) =>
      isWall({ ...roomBy(room, by, down), isEast: true }, half),
    standsSouth: (by, down, half) =>
      isWall({ ...roomBy(room, by, down), isEast: false }, half),
    cuts: (by, down) => {
      const cuts = cutsOf(roomBy(room, by, down));
      return sidesBy((side) => cuts.some(({ corner }) => corner === side));
    },
    past: sidesBy((side) =>
      cutsOf(roomAcross(room, side)).some(
        ({ corner, beyond }) =>
          corner === turnedCorner(side, 2) && beyond !== null,
      ),
    ),
  };
}
