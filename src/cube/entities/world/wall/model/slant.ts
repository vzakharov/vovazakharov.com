import { memo } from '@/dice/shared/lib/memo';

import { type Span, type Spot, stretchesApart } from '../../line';
import type { RolledMaze } from '../../maze';
import { TRACK_CLEAR } from '../../metro';
import {
  type DoorWall,
  isRoom,
  type Room,
  roomKey,
  stepped,
  STEPS,
} from '../../room';
import {
  type Corner,
  cornerPoint,
  CORNERS,
  type Cut,
  endOf,
  type Half,
  roomAcross,
  roomAround,
  slantLine,
  type Slants,
  turnedCorner,
} from './corner';
import { opens, type Walls } from './walls';

/** A floor some of whose rooms are restrooms. */
export type WithRestrooms = { isRestroom: (room: Room) => boolean };

/** What a floor's slanted walls are worked out from, besides its walls. */
type Kept = {
  /** Whether a door is in one of `room`'s walls, which then stays as it is. */
  hasDoor: (room: Room) => boolean;
  /** Whether `room` keeps its four corners, whatever is round it, but one that `tunnelCornerOf` has cut. */
  isSquare: (room: Room) => boolean;
  /** The corner that a room of a tunnel is cut across whatever is round it, null where there is none: no other room has it. */
  tunnelCornerOf: (room: Room) => Corner | null;
};

/**
 * The corner a slanted wall takes off a room of a tunnel, which has the tunnel
 * bend with its tracks and not by whole rooms: one between two closed sides,
 * so far from the tracks that a train goes by, and of two such the farther.
 * Null where there is none, for a room with a door, and for any not a tunnel's.
 */
export function tunnelCorners(
  { groundOf, spansBy }: RolledMaze,
  walls: Walls,
  hasDoor: (room: Room) => boolean,
): Kept['tunnelCornerOf'] {
  const kept = memo<Corner | null>();

  function clearBy(room: Room, corner: Corner, spans: readonly Span[]): number {
    const [from, to] = slantLine(corner).map(
      ({ u, v }): Spot => [Number(room.x) + u, Number(room.y) + v],
    );
    if (from === undefined || to === undefined) return 0;
    return Math.min(
      ...spans.map((span) =>
        stretchesApart([from, to], [span.from.at, span.to.at]),
      ),
    );
  }

  return (room) => {
    if (groundOf(room) !== 'tunnel') return null;
    return kept(roomKey(room), () => {
      const closed = CORNERS.filter((corner) =>
        [corner, turnedCorner(corner, 1)].every(
          (side) => !opens(walls, room, STEPS[side]),
        ),
      );
      if (closed.length === 0 || hasDoor(room)) return null;
      const spans = spansBy(room);
      const [farthest] = closed
        .map((corner) => ({ corner, clear: clearBy(room, corner, spans) }))
        .filter(({ clear }) => clear >= TRACK_CLEAR)
        .toSorted((a, b) => b.clear - a.clear);
      return farthest?.corner ?? null;
    });
  };
}

/**
 * How many rooms each way from a room what `Slants` say of it is told by: of
 * its walls, of its corners and of the rooms it meets there.
 */
export const SLANTS_TOLD_BY = 4;

/** What the slanted walls make of the point where four rooms meet. */
type Met = {
  /** The cut each of the four rooms has here, by which corner of its own the point is. */
  cuts: ReadonlyMap<Corner, Cut>;
  /** Which walls that end here lost their half, by the corner the point is of the room before them, clockwise. */
  gone: ReadonlySet<Corner>;
};

/** Which of the walls that meet at the end of `half` of `wall` it is: the one after that corner's room, clockwise. */
const placeAt = ({ isEast }: DoorWall, half: Half): Corner => {
  if (isEast) return half === 0 ? 2 : 0;
  return half === 0 ? 1 : 3;
};

/**
 * The slanted walls of a floor with `walls`, which straighten its staircases:
 * runs of rooms each open on two adjoining sides, turn and turn about, so that
 * they make one passage aslant.
 *
 * A room of such a run is cut across the corner between its two closed sides.
 * Where the two rooms beside a third are both cut and in line, the line runs
 * on across that room's corner too. No room is cut across more than one. A
 * corner so crossed, and one that no wall but its own two reaches, is open to
 * both the rooms beside it, and goes to one of them for a part of its own
 * floor: to a dead end, or else to the first of them clockwise. The halves of
 * the walls round a corner that changed hands are gone, and so is the half that
 * would be left standing with nothing at its end.
 *
 * What becomes of a point is decided by the four rooms that meet there, and of
 * those rooms by the rooms round them, so a floor of any size is asked about
 * one room at a time.
 *
 * A corner cut off a tunnel is walled in and no one's. Where two such cuts are
 * in line, the room between them gives the tunnel its corner, as in any run;
 * between a tunnel's cut and a room's of the maze it gives none, which would
 * open the one to the other.
 */
export function slantsOf(
  walls: Walls,
  { hasDoor, isSquare, tunnelCornerOf }: Kept,
): Slants {
  const bends = memo<Corner | null>();
  const cutCorners = memo<Corner | null>();
  const points = memo<Met>();
  const ends = memo<ReadonlySet<Corner>>();
  const cutsKept = memo<readonly Cut[]>();

  const isShut = (room: Room, side: Corner): boolean =>
    !opens(walls, room, STEPS[side]);

  /** The corner between the closed sides of a room open on the other two alone, null for any other. */
  const bendOf = (room: Room): Corner | null =>
    bends(roomKey(room), () => {
      if (!isRoom(room.n, room.x, room.y)) return null;
      const corner = CORNERS.find(
        (one) =>
          isShut(room, one) &&
          isShut(room, turnedCorner(one, 1)) &&
          !isShut(room, turnedCorner(one, 2)) &&
          !isShut(room, turnedCorner(one, 3)),
      );
      return corner === undefined || hasDoor(room) || isSquare(room)
        ? null
        : corner;
    });

  /** The corner a room is cut across, between its closed sides; null for a room not cut. */
  const cutCornerOf = (room: Room): Corner | null =>
    cutCorners(roomKey(room), () => {
      if (!isRoom(room.n, room.x, room.y)) return null;
      const inTunnel = tunnelCornerOf(room);
      if (inTunnel !== null) return inTunnel;
      const corner = bendOf(room);
      if (corner === null) return null;
      const isInLine = [1, 3].some(
        (quarters) =>
          bendOf(roomAcross(room, turnedCorner(corner, quarters))) === corner,
      );
      const isAmidst = [2, 3].every(
        (quarters) =>
          bendOf(stepped(room, STEPS[turnedCorner(corner, quarters)])) ===
          turnedCorner(corner, 2),
      );
      return isInLine || isAmidst ? corner : null;
    });

  /**
   * Whether the wall that ends at `point` between the room whose `corner` it
   * is and the next one round is closed.
   */
  const isWalled = (point: Room, corner: Corner): boolean =>
    isShut(roomAround(point, corner), corner);

  const isDeadEnd = (room: Room): boolean =>
    CORNERS.filter((side) => isShut(room, side)).length === 3;

  /** The room beside the one whose `corner` is at `point` that takes the corner. */
  const takerAt = (point: Room, corner: Corner): Room => {
    const next = roomAround(point, turnedCorner(corner, 1));
    const last = roomAround(point, turnedCorner(corner, 3));
    return isDeadEnd(last) && !isDeadEnd(next) ? last : next;
  };

  const metAt = (point: Room): Met =>
    points(roomKey(point), () => {
      const around = CORNERS.map((corner) => {
        const room = roomAround(point, corner);
        const cut = cutCornerOf(room);
        return { cut, isTunnels: cut !== null && tunnelCornerOf(room) === cut };
      });
      const cuts = new Map<Corner, Cut>();
      const gone = new Set<Corner>();
      for (const corner of CORNERS) {
        const room = roomAround(point, corner);
        const own = around[corner];
        const [next, last] = [1, 3].map(
          (quarters) => around[turnedCorner(corner, quarters)],
        );
        const isCrossed =
          [next, last].every(
            (beside) => beside?.cut === turnedCorner(corner, 2),
          ) &&
          next?.isTunnels === last?.isTunnels &&
          !isSquare(room);
        const isCut = own?.cut === corner;
        if (!isCrossed && !isCut) continue;
        const changesHands =
          isCrossed ||
          (own?.isTunnels === false &&
            [1, 2].every((on) => !isWalled(point, turnedCorner(corner, on))));
        cuts.set(corner, {
          corner,
          beyond: changesHands ? takerAt(point, corner) : null,
        });
        if (changesHands) gone.add(corner).add(turnedCorner(corner, 3));
      }
      return { cuts, gone };
    });

  /** Whether the half that ends at `point` of the closed wall after `corner` there is gone. */
  const isGoneAt = (point: Room, corner: Corner): boolean => {
    if (metAt(point).gone.has(corner)) return true;
    if (CORNERS.some((one) => one !== corner && isWalled(point, one)))
      return false;
    // Alone at this end, it is gone where a slanted wall ends in its middle:
    // one that cuts a room beside it at its other end.
    const { cuts } = metAt(stepped(point, STEPS[turnedCorner(corner, 3)]));
    return [2, 3].some((quarters) => cuts.has(turnedCorner(corner, quarters)));
  };

  /** The walls that end at `point` whose halves there are gone, as `Met` tells them apart. */
  const goneAt = (point: Room): ReadonlySet<Corner> =>
    ends(
      roomKey(point),
      () => new Set(CORNERS.filter((corner) => isGoneAt(point, corner))),
    );

  return {
    cutsOf: (room) =>
      cutsKept(roomKey(room), () =>
        CORNERS.flatMap((corner) => {
          const cut = metAt(cornerPoint(room, corner)).cuts.get(corner);
          return cut === undefined ? [] : [cut];
        }),
      ),
    stands: (wall, half) => !goneAt(endOf(wall, half)).has(placeAt(wall, half)),
    isBare: (point) => {
      const gone = goneAt(point);
      if (gone.size === 0) return false;
      const walled = CORNERS.filter((corner) => isWalled(point, corner));
      return walled.length > 0 && walled.every((corner) => gone.has(corner));
    },
  };
}
