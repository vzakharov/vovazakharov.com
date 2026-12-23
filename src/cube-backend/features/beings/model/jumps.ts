import {
  type Facing,
  farSideOf,
  fromOtherSide,
  PORTALS,
  portalsNear,
  type RolledMaze,
  type Room,
  roomBeyond,
} from '@/cube/entities/world';

import { jumpsAhead } from './hopes';
import { likelyRooms, roomBefore, roomsTo } from './route';

/** How far a being looks for a portal: the rooms each way from its own. */
export const PORTAL_REACH = 12;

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

/** What a being is after, as a choice of doors sees it. */
export type Errand = {
  /** The floor it is after, one with portals. */
  goal: number;
  pace: number;
  /**
   * The seconds left once through a door from floor `from` into `room`, where
   * that is known better than by the floor alone; null where it is not.
   */
  left: (from: number, room: Room) => number | null;
};

/** A door to go through at a moment, and the seconds it takes to the errand's end that way. */
export type Jump = { door: Facing; at: number; costs: number };

type Doorway = { door: Facing; walk: number };

/** The doors of the portals near `from`, each from the side nearer on foot, with the walk to it in seconds. */
function doorwaysFrom(
  rolled: RolledMaze,
  from: Room,
  pace: number,
  isWalked: boolean,
): Doorway[] {
  const near = portalsNear(rolled, from, PORTAL_REACH).slice(0, LOOK.doors);
  return near.flatMap(({ wall }) => {
    const sides: Facing[] = [
      { ...wall, toward: 1 },
      { ...wall, toward: -1 },
    ];
    const ways = sides.map((door): Doorway => {
      const before = roomBefore(door);
      const rooms = isWalked
        ? roomsTo(rolled, from, before, LOOK.farthest)
        : likelyRooms(rolled, from.n, from, before);
      const walk = rooms > LOOK.farthest ? Infinity : (rooms + 0.5) / pace;
      return { door, walk };
    });
    const nearer = ways.reduce((a, b) => (b.walk < a.walk ? b : a));
    return Number.isFinite(nearer.walk) ? [nearer] : [];
  });
}

/** A jump, the room it lands in, and the first jump of the way that led to it. */
type Reached = Jump & { room: Room; first: Jump };

/** Every jump to be had from `from` at `now`, a few minutes waited out among them, unordered. */
function jumpsFrom(
  rolled: RolledMaze,
  from: Room,
  now: number,
  { goal, pace, left }: Errand,
  waits: number,
  isWalked: boolean,
): Array<Jump & { room: Room }> {
  const { periodMs } = PORTALS;
  return doorwaysFrom(rolled, from, pace, isWalked).flatMap(
    ({ door, walk }) => {
      const arrives = now + 1000 * walk;
      const minute = Math.floor((arrives + SPARE.before) / periodMs);
      return Array.from({ length: waits + 1 }, (_, wait) => {
        const opens = (minute + wait) * periodMs + SPARE.after;
        const at = Math.max(arrives, opens);
        const far = farSideOf(door, at, rolled);
        if (far === null) return null;
        const room = roomBeyond(far);
        const known = left(from.n, room);
        // A door back onto its own floor brings it no nearer another.
        if (known === null && room.n === from.n) return null;
        const after = known ?? (jumpsAhead(room.n, goal) * LEG) / pace;
        return { door, at, room, costs: (at - now) / 1000 + after };
      }).filter((jump) => jump !== null);
    },
  );
}

/**
 * The jump to make from `from` at `now` for `errand`: of the nearest portals,
 * each read at the minute it would be reached, the one whose way on takes the
 * least time — looked at three jumps deep along the best few, and past that
 * by how many jumps a floor is from the goal on average. Null where no portal
 * is near.
 */
export function bestJump(
  rolled: RolledMaze,
  from: Room,
  now: number,
  errand: Errand,
): Jump | null {
  const ways: Reached[] = jumpsFrom(
    rolled,
    from,
    now,
    errand,
    LOOK.waits[0],
    true,
  ).map((jump) => ({ ...jump, first: jump }));
  let tips = ways;
  for (const [depth, beyond] of LOOK.beyond.entries()) {
    const looked = tips
      .toSorted((a, b) => a.costs - b.costs)
      .slice(0, beyond)
      .filter(({ room }) => room.n !== errand.goal);
    tips = looked.flatMap(({ room, at, first }) =>
      jumpsFrom(
        rolled,
        room,
        at,
        errand,
        LOOK.waits[depth + 1] ?? 0,
        false,
      ).map((jump) => ({
        ...jump,
        costs: (at - now) / 1000 + jump.costs,
        first,
      })),
    );
    ways.push(...tips);
  }
  if (ways.length === 0) return null;
  const { first, costs } = ways.reduce((a, b) => (b.costs < a.costs ? b : a));
  return { ...first, costs };
}

/**
 * The portal door nearest `room` that a walk of `least` to `most` rooms parts
 * from it, as one coming out of it goes; null where none is near.
 */
export function doorNear(
  rolled: RolledMaze,
  room: Room,
  least: number,
  most: number,
): Facing | null {
  for (const reach of [PORTAL_REACH, 2 * PORTAL_REACH]) {
    for (const { wall } of portalsNear(rolled, room, reach)) {
      const out: Facing = { ...wall, toward: 1 };
      for (const far of [out, fromOtherSide(out)]) {
        const rooms = roomsTo(rolled, roomBeyond(far), room, most);
        if (rooms >= least && rooms <= most) return far;
      }
    }
  }
  return null;
}
