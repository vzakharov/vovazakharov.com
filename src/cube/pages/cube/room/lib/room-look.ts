import { bitsOf } from '@/cube/shared/lib/sides';
import {
  roomFlags,
  schemeNumber,
  themeOf,
  type WallsAround,
  wallWords,
} from '@/cube/entities/theme';
import {
  type Built,
  type DoorWall,
  type Half,
  isLevel,
  isLost,
  isRoom,
  isSunk,
  isViewers,
  type Joined,
  joinedTo,
  type Laid,
  type Lots,
  opens,
  placed,
  type RolledTraits,
  type Room,
  roomKey,
  stepped,
  STEPS,
  turnedCorner,
} from '@/cube/entities/world';

import { cellOf, type RoomLook } from '../../mesh';
import { stationLookBy } from '../../stations';

/** The room `east` and `south` rooms from `room`, on its floor or off it. */
const roomFrom = ({ n, x, y }: Room, east: number, south: number): Room => ({
  n,
  x: x + BigInt(east),
  y: y + BigInt(south),
});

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

/**
 * What of the floor around a room is its suite's, as a vertex holds it: by
 * side, through its north or west half and then through the other, then by
 * corner.
 */
const joinedBits = ({ beside: [first, second], across }: Joined): number =>
  bitsOf(first) | (bitsOf(second) << 4) | (bitsOf(across) << 8);

/** What `room` is, as its flags say it. */
function kindOf(
  room: Room,
  { isRestroom, groundOf, footingOf }: Built,
): Parameters<typeof roomFlags>[0]['roomKind'] {
  if (isRestroom(room)) return 'restroom';
  if (groundOf(room) === 'maze') return 'maze';
  const footing = footingOf(room);
  if (isLevel(footing)) return 'station';
  return isSunk(footing) ? 'tunnel' : 'pit';
}

/** Whose a bought room is, as a vertex holds it: the viewer's, over `joinedBits`. */
const OWN_BIT = 1 << 12;

/**
 * How the suite of `room`, those of its buyer that adjoin, goes on around it,
 * and whether it is the viewer's: nothing for a room nobody bought, or one that
 * `isLost`.
 */
function boughtBits(room: Room, walls: Laid, lots: Lots): number {
  const key = roomKey(room);
  const lot = lots.sold.get(key);
  if (lot === undefined || isLost(walls, room)) return 0;
  const isTheirs = (beside: string): boolean =>
    lots.sold.get(beside)?.owner === lot.owner;
  return (
    joinedBits(joinedTo(room, walls.slants, isTheirs)) |
    (isViewers(lots, key) ? OWN_BIT : 0)
  );
}

/**
 * Each room's look for an eye in room `eye`, resolved once per room: where it
 * stands, its own word, its flags — which rooms about it have lamps that work,
 * those of its floor's failed ones not, a restroom's always, a tunnel's never —
 * where walls stand about it, and what of `lots` a border about it is drawn by.
 */
export function roomLooks(
  eye: Room,
  walls: Built,
  rolled: RolledTraits,
  lots: Lots,
): (room: Room) => RoomLook {
  const known = new Map<string, RoomLook>();
  const isLit = (room: Room): boolean =>
    isRoom(room.n, room.x, room.y) &&
    (walls.isRestroom(room) ||
      (rolled.room.at(room).lamp >= themeOf(walls.dressOf(room)).dark &&
        !isSunk(walls.footingOf(room))));
  const look = (room: Room): RoomLook => {
    const { grain } = rolled.room.at(room);
    const roomKind = kindOf(room, walls);
    return {
      ...placed(eye, room),
      dress: walls.dressOf(room),
      ...wallWords(wallsAbout(room, walls)),
      seed: grain,
      flags: roomFlags({
        isLit: (east, south) => isLit(roomFrom(room, east, south)),
        roomKind,
        lookNumber:
          roomKind === 'restroom'
            ? schemeNumber(grain)
            : stationLookBy(walls, room),
      }),
      cell: cellOf(room) | (boughtBits(room, walls, lots) << 16),
    };
  };
  return (room) => {
    const key = roomKey(room);
    const found = known.get(key) ?? look(room);
    known.set(key, found);
    return found;
  };
}
