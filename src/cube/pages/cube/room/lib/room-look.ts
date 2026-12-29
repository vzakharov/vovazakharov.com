import { bitsOf } from '@/cube/shared/lib/sides';
import {
  roomFlags,
  schemeNumber,
  themeOf,
  wallWords,
} from '@/cube/entities/theme';
import {
  isRoom,
  isViewers,
  type Joined,
  joinedTo,
  type Laid,
  type Lots,
  placed,
  type RolledTraits,
  type Room,
  roomKey,
} from '@/cube/entities/world';

<<<<<<< HEAD
import type { RoomLook } from '../../mesh';
import { roomBy, wallsAbout } from './walls-about';

/** How many low bits of a room's place a vertex carries on each axis. */
const CELL_BITS = 6n;
const CELL_MASK = (1n << CELL_BITS) - 1n;

/**
 * The place of a room on its floor as a vertex holds it: the low bits of its
 * column, then of its row a byte up. A pattern drawn across rooms repeats
 * every 64 of them, farther than an eye sees.
 */
export const cellOf = ({ x, y }: Room): number =>
  Number(x & CELL_MASK) | (Number(y & CELL_MASK) << 8);

/**
 * What of the floor around a room is its suite's, as a vertex holds it: by
 * side, through its north or west half and then through the other, then by
 * corner.
 */
const joinedBits = ({ beside: [first, second], across }: Joined): number =>
  bitsOf(first) | (bitsOf(second) << 4) | (bitsOf(across) << 8);

/** Whose a bought room is, as a vertex holds it: the viewer's, over `joinedBits`. */
const OWN_BIT = 1 << 12;

/**
 * How the suite of `room`, those of its buyer that adjoin, goes on around it,
 * and whether it is the viewer's: nothing for a room nobody bought.
 */
function boughtBits(room: Room, { slants }: Laid, lots: Lots): number {
  const key = roomKey(room);
  const lot = lots.sold.get(key);
  if (lot === undefined) return 0;
  const isTheirs = (beside: string): boolean =>
    lots.sold.get(beside)?.owner === lot.owner;
  return (
    joinedBits(joinedTo(room, slants, isTheirs)) |
    (isViewers(lots, key) ? OWN_BIT : 0)
  );
}
=======
import { cellOf, type RoomLook } from '../../mesh';
import { roomStateOf } from './room-state';

/** Which of the rooms around one are its suite's, as a vertex holds it: by side, then by corner. */
const joinedBits = ({ beside, across }: Joined): number =>
  bitsOf(beside) | (bitsOf(across) << 4);
>>>>>>> origin/main

/**
 * Each room's look for an eye in room `eye`, resolved once per room: where it
 * stands, its own word, its flags — which rooms about it have lamps that work,
 * those of its floor's failed ones not, a restroom's always — where walls stand
 * about it, and what of `lots` a border about it is drawn by.
 */
export function roomLooks(
  eye: Room,
  walls: Laid,
  rolled: RolledTraits,
  lots: Lots,
): (room: Room) => RoomLook {
  const known = new Map<string, RoomLook>();
  const isLit = (room: Room): boolean =>
    isRoom(room.n, room.x, room.y) &&
    (walls.isRestroom(room) ||
      rolled.room.at(room).lamp >= themeOf(room.n).dark);
  const look = (room: Room): RoomLook => {
    const { grain } = rolled.room.at(room);
    return {
      ...placed(eye, room),
      ...wallWords(wallsAbout(room, walls)),
      seed: grain,
      flags: roomFlags({
        isLit: (east, south) => isLit(roomBy(room, east, south)),
        scheme: walls.isRestroom(room) ? schemeNumber(grain) : null,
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
