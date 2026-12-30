import { pick } from '@/kernel/shared/lib/collections';

import type { Location } from '@/cube/shared/backend-protocol';
import { BODY_RADIUS } from '@/cube/shared/lib/body';
import {
  type Gap,
  gapsOf,
  type InRoom,
  isPast,
  onItsFloor,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import { type Point, pointIn, roomUnder } from './course';
import type { Senses } from './senses';

/**
 * `at` as `onItsFloor` tells it. With `u` and `v` past its room's edges it is a
 * place to reckon with, never one to store or to tell of.
 */
export function grounded(
  { walls: { slants } }: Senses,
  at: Location,
): Location {
  const spot = { ...roomAt(at.room), ...pick(at, 'u', 'v') };
  const { u, v, ...room } = onItsFloor(slants, spot);
  return { ...at, room: roomKey(room), u, v };
}

/** Those of `spots` a body can stand at in `room`: clear of its slanted walls, on its side of them. */
export const spotsIn = (
  { walls: { slants } }: Senses,
  room: Room,
  spots: readonly InRoom[],
): InRoom[] =>
  spots.filter((spot) =>
    slants
      .cutsOf(room)
      .every(({ corner }) => !isPast(spot, corner, BODY_RADIUS)),
  );

/** Whether a body going straight from `a` to `b` gets through `gap`, all in one frame. */
function isThrough({ left, right }: Gap, a: Point, b: Point): boolean {
  const [east, south] = [b[0] - a[0], b[1] - a[1]];
  const far = Math.hypot(east, south);
  const [one, other] = [left, right].map(
    ({ u, v }) => (east * (v - a[1]) - south * (u - a[0])) / far,
  );
  if (one === undefined || other === undefined) return false;
  return (
    one * other < 0 && Math.min(Math.abs(one), Math.abs(other)) >= BODY_RADIUS
  );
}

/**
 * Whether a body going straight from `at` to `to` gets by a gap in the walls of
 * the room of `at` into the area `isInto` picks.
 */
function getsInto(
  { walls }: Senses,
  at: Location,
  to: Location,
  isInto: (into: Gap['into']) => boolean,
): boolean {
  const room = roomAt(at.room);
  return gapsOf(walls, { room, corner: null })
    .filter(({ into }) => isInto(into))
    .some((gap) => isThrough(gap, [at.u, at.v], pointIn(room, to)));
}

/**
 * Whether the way straight from `at`, as `grounded` has it, to `to` goes by the
 * gap between its room and the corner `at` is in, where that is one the room
 * has of the square beside.
 */
function clearsCorner(senses: Senses, at: Location, to: Location): boolean {
  const under = roomUnder(roomAt(at.room), [at.u, at.v]);
  return (
    under === at.room ||
    getsInto(
      senses,
      at,
      to,
      ({ room, corner }) => corner !== null && roomKey(room) === under,
    )
  );
}

/**
 * Whether nothing is between two bodies in rooms next to each other whose wall
 * is closed: they are either side of the half of it that a slanted wall did
 * away with.
 */
export const isAcrossGap = (
  senses: Senses,
  at: Location,
  to: Location,
): boolean =>
  getsInto(
    senses,
    at,
    to,
    ({ room, corner }) => corner === null && roomKey(room) === to.room,
  ) &&
  clearsCorner(senses, at, to) &&
  clearsCorner(senses, to, at);
