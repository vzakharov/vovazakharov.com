import type { WallsAround } from '@/cube/entities/theme';
import {
  type DoorWall,
  type Half,
  type Laid,
  opens,
  type Room,
  roomKey,
  stepped,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

/** The room `east` and `south` rooms from `room`, on its floor or off it. */
export const roomFrom = (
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
      isWall({ ...roomFrom(room, by, down), isEast: true }, half),
    standsSouth: (by, down, half) =>
      isWall({ ...roomFrom(room, by, down), isEast: false }, half),
    slant: (by, down) => {
      const at = roomFrom(room, by, down);
      const [cut] = cutsOf(at);
      if (cut === undefined) return null;
      const { corner, beyond } = cut;
      if (beyond === null) return { corner, givenThrough: null };
      const isFirst = roomKey(beyond) === roomKey(stepped(at, STEPS[corner]));
      return {
        corner,
        givenThrough: isFirst ? corner : turnedCorner(corner, 1),
      };
    },
  };
}
