import {
  type DoorWall,
  type Facing,
  farSideOf,
  fromOtherSide,
  type InRoomOf,
  isSameWall,
  likelyRooms,
  PORTALS,
  portalsNear,
  type RolledMaze,
  type Room,
  roomBefore,
  roomBeyond,
  roomsTo,
} from '@/cube/entities/world';

import type { AtTempo } from '../../course';
import { jumpsAhead } from './hopes';

/** How far a being looks for a portal: the rooms each way from its own. */
const PORTAL_REACH = 12;

/** What bounds the search: every number here multiplies the work of one decision. */
const LOOK = {
  /** The nearest portals tried from the room it stands in, and from one it would come out in. */
  doors: 3,
  /** The longest walk to a door, in rooms. */
  farthest: 70,
  /** The landings of each jump looked past, best first: three jumps in all. */
  beyond: [3, 2],
  /** The later minutes it would stand waiting at a door for. */
  waits: [2, 1, 1],
} as const;

/** Rooms walked between one portal and the next. */
const LEG = 26;

/** Milliseconds a being leaves itself before a door's minute turns, and after. */
const SPARE = { before: 1500, after: 300 } as const;

/** The portal a being came out of last, null before it has been through one. */
type WithBehind = { behind: DoorWall | null };

/** How a being goes on from where it came out. */
export type Leaving = WithBehind & {
  /** Whether it goes straight back into that portal, once it leads elsewhere. */
  turnsBack: boolean;
};

/** What a being is after, as a choice of doors sees it. */
export type Errand = AtTempo &
  Leaving & {
    /** The floor it is after, one with portals. */
    sought: number;
    /**
     * The seconds left once through a door from floor `from` into `room`, where
     * that is known better than by the floor alone; null where it is not.
     */
    left: (from: number, room: Room) => number | null;
  };

/** A door to go through at a moment, and the seconds it takes to the errand's end that way. */
export type Jump = ThroughDoor & { opens: number; costs: number };

/** The moment from which a portal is to be had, everybody else on their way to it being through: 0 where nobody is. */
export type FreeFrom = (wall: DoorWall) => number;

const AT_ONCE: FreeFrom = () => 0;

type ThroughDoor = { door: Facing };

type Doorway = ThroughDoor & { takes: number };

/** The doors of the portals near `from`, each from the side nearer on foot, with the walk to it in seconds. */
function doorwaysFrom(
  rolled: RolledMaze,
  from: Room,
  sidesPerSecond: number,
  isWalked: boolean,
  isOpen: (wall: DoorWall) => boolean,
): Doorway[] {
  const near = portalsNear(rolled, from, PORTAL_REACH)
    .filter((wall) => isOpen(wall))
    .slice(0, LOOK.doors);
  return near.flatMap((wall) => {
    const sides: Facing[] = [
      { ...wall, toward: 1 },
      { ...wall, toward: -1 },
    ];
    const ways = sides.map((door): Doorway => {
      const before = roomBefore(door);
      const rooms = isWalked
        ? roomsTo(rolled, from, before, LOOK.farthest)
        : likelyRooms(rolled, from.n, from, before);
      const takes =
        rooms > LOOK.farthest ? Infinity : (rooms + 0.5) / sidesPerSecond;
      return { door, takes };
    });
    return ways
      .filter(({ takes }) => Number.isFinite(takes))
      .toSorted((a, b) => a.takes - b.takes)
      .slice(0, 1);
  });
}

/** A jump, the portal it comes out of and the room it lands in. */
type Landing = Jump & WithBehind & InRoomOf;

/** A landing, and the first jump of the way that led to it. */
type Reached = Landing & { first: Jump };

/** Every jump to be had from `from` at `now`, a few minutes waited out among them, unordered. */
function jumpsFrom(
  rolled: RolledMaze,
  from: Room,
  now: number,
  { sought, sidesPerSecond, left, behind, turnsBack }: Errand,
  waits: number,
  isWalked: boolean,
  freeFrom = AT_ONCE,
): Landing[] {
  const { periodMs } = PORTALS;
  const isOpen = (wall: DoorWall): boolean =>
    turnsBack || behind === null || !isSameWall(behind, wall);
  return doorwaysFrom(rolled, from, sidesPerSecond, isWalked, isOpen).flatMap(
    ({ door, takes }) => {
      const arrives = Math.max(now + 1000 * takes, freeFrom(door));
      const minute = Math.floor((arrives + SPARE.before) / periodMs);
      return Array.from({ length: waits + 1 }, (_, wait) => {
        const turns = (minute + wait) * periodMs + SPARE.after;
        const opens = Math.max(arrives, turns);
        const far = farSideOf(door, opens, rolled);
        if (far === null) return null;
        const room = roomBeyond(far);
        const known = left(from.n, room);
        // A door back onto its own floor brings it no nearer another.
        if (known === null && room.n === from.n) return null;
        const after =
          known ?? (jumpsAhead(room.n, sought) * LEG) / sidesPerSecond;
        const costs = (opens - now) / 1000 + after;
        return { door, opens, behind: far, room, costs };
      }).filter((jump) => jump !== null);
    },
  );
}

/**
 * The jump to make from `from` at `now` for `errand`: of the nearest portals,
 * each read at the minute it would be reached or is `freeFrom`, the one whose
 * way on takes the least time, looked at three jumps deep along the best few,
 * and past that by how many jumps a floor is from the one sought on average.
 * Null where no portal is near.
 */
export function bestJump(
  rolled: RolledMaze,
  from: Room,
  now: number,
  freeFrom: FreeFrom,
  errand: Errand,
): Jump | null {
  const ways: Reached[] = jumpsFrom(
    rolled,
    from,
    now,
    errand,
    LOOK.waits[0],
    true,
    freeFrom,
  ).map((jump) => ({ ...jump, first: jump }));
  let tips = ways;
  for (const [depth, beyond] of LOOK.beyond.entries()) {
    const looked = tips
      .toSorted((a, b) => a.costs - b.costs)
      .slice(0, beyond)
      .filter(({ room }) => room.n !== errand.sought);
    tips = looked.flatMap(({ room, opens, first, behind }) =>
      jumpsFrom(
        rolled,
        room,
        opens,
        { ...errand, behind },
        LOOK.waits[depth + 1] ?? 0,
        false,
      ).map((jump) => ({
        ...jump,
        costs: (opens - now) / 1000 + jump.costs,
        first,
      })),
    );
    ways.push(...tips);
  }
  const [best] = ways.toSorted((a, b) => a.costs - b.costs);
  if (best === undefined) return null;
  const { first, costs } = best;
  return { ...first, costs };
}

/**
 * The portal door a walk of `least` to `most` rooms parts from `room`, as one
 * coming out of it goes: the likeliest short of the nearest portals, a wider
 * square of them read only where the ones close by are walled off, and of
 * those that `may` be come out of alone. Null where there is none in the
 * widest.
 */
export function doorNear(
  rolled: RolledMaze,
  room: Room,
  least: number,
  most: number,
  may: (far: Facing) => boolean = () => true,
): Facing | null {
  for (const reach of [1, 2, 4].map((wider) => wider * PORTAL_REACH)) {
    const doors = portalsNear(rolled, room, reach)
      .flatMap((wall) => {
        const out: Facing = { ...wall, toward: 1 };
        return [out, fromOtherSide(out)];
      })
      .map((far) => {
        const from = roomBeyond(far);
        return { far, from, likely: likelyRooms(rolled, room.n, from, room) };
      })
      .toSorted((a, b) => a.likely - b.likely);
    const door = doors.find(({ far, from }) => {
      if (!may(far)) return false;
      const rooms = roomsTo(rolled, from, room, most);
      return rooms >= least && rooms <= most;
    });
    if (door !== undefined) return door.far;
  }
  return null;
}
