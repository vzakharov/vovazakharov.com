import { CEILING_HEIGHT } from '@/cube/shared/lib/room-shape';
import {
  BED,
  type Built,
  type Facet,
  facet,
  isLevel,
  placed,
  plus,
  type Pose,
  type Room,
  roomKey,
  type RoomSide,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { type HungBoards, pack, type RoomLook } from '../../mesh';
import type { Rooms } from '../../others';
import { allRound, openEnds } from '../lib/ends';
import { frameAt, SHEET_FRAMES, tickAt } from '../lib/glitches';
import { drawLoading } from './loading-sheet';

const NONE: HungBoards = { key: '', boards: [] };

/** `frame` of the sheet from `top` down to `foot`, in shares of it. */
const printedOn = (
  frame: number,
  [top, foot]: readonly [number, number],
): Facet['printed'] => {
  const [from, to] = [
    (frame + top) / SHEET_FRAMES,
    (frame + foot) / SHEET_FRAMES,
  ];
  return [
    [0, to],
    [1, to],
    [1, from],
    [0, from],
  ];
};

/** The sheet's top edge, where there is nothing on it: what hangs under a floor's level is all of that. */
const BLANK = [0, 0.02] as const;

/** The sheet across the side of a room at `place`, showing `frame` to who is in it, and blank from its floor to its `foot`. */
function across(
  { room, step: [dx, dy] }: RoomSide,
  { origin, roomSide: side }: ReturnType<typeof placed>,
  foot: number,
  frame: number,
): Facet[] {
  const along: Vec3 = [-dy * side, 0, dx * side];
  const middle: Vec3 = [((1 + dx) / 2) * side, 0, ((1 + dy) / 2) * side];
  const corner = plus(plus(origin, middle), times(along, -0.5));
  const sheet = {
    ...facet(corner, along, [0, CEILING_HEIGHT * side, 0], room),
    printed: printedOn(frame, [0, 1]),
  };
  if (foot === 0) return [sheet];
  const under = facet(
    plus(corner, [0, foot * side, 0]),
    along,
    [0, -foot * side, 0],
    room,
  );
  return [sheet, { ...under, printed: printedOn(frame, BLANK) }];
}

/** Whether an eye in `at` is at most a step from one of `seats`, as far as a mesh built for them holds all it sees. */
const isAStepOff = (seats: readonly Room[], at: Room): boolean =>
  seats.some(({ x, y }) => {
    const [east, south] = [at.x - x, at.y - y];
    return east * east + south * south <= 1n;
  });

/**
 * What hangs at each instant where `rooms`, built in the frame of `pose` for an
 * eye in any of `seats`, end, as seen by who is in `at`: nothing until they are farther than the view was
 * built for, then a sheet across every way on to a room that is not there, or
 * all round them where that is the one they are in.
 */
export function unlaidAt(
  walls: Built,
  pose: Pose,
  seats: readonly Room[],
  near: readonly Room[],
  rooms: Rooms,
  lookOf: (room: Room) => RoomLook,
): (at: Room, epochMs: number) => HungBoards {
  let ends: RoomSide[] | null = null;
  const facetsOf = (at: Room, tick: number): Facet[] => {
    if (!rooms.has(roomKey(at))) {
      // Nothing is known of that room, so it is lit as the one the mesh is of.
      return allRound(at)
        .flatMap((end, nth) =>
          across(end, placed(pose, at), 0, frameAt(nth, tick)),
        )
        .map((one) => ({ ...one, room: pose }));
    }
    ends ??= openEnds(walls, seats, near, rooms);
    return ends.flatMap((end, nth) => {
      const foot = isLevel(walls.footingOf(end.room)) ? 0 : BED;
      return across(end, placed(pose, end.room), foot, frameAt(nth, tick));
    });
  };
  return (at, epochMs) => {
    if (at.n !== pose.n || isAStepOff(seats, at)) return NONE;
    const tick = tickAt(epochMs);
    const facets = facetsOf(at, tick);
    if (facets.length === 0) return NONE;
    const scenery = pack(
      facets.map((one) => ({ ...one, surface: 'held' as const })),
      lookOf,
    );
    const key = `${String(tick)}/${rooms.has(roomKey(at)) ? '' : roomKey(at)}`;
    return { key, boards: [{ id: 'loading', image: drawLoading, scenery }] };
  };
}
