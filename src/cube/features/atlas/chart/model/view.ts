import { pick } from '@/kernel/shared/lib/collections';
import type { Sized } from '@/kernel/shared/typings';

import type { Placed, Square, WithSide } from '@/scene/shared/lib/plane';

import { roomsAcross } from '@/cube/shared/lib/room-shape';
import type { Cell, Floored, InRoom, Room } from '@/cube/entities/world';

/**
 * What a map of floor `n` shows: the point at its middle, `at` in the frame of
 * the room `anchor`, and `side`, the pixels a room's side takes. A floor runs
 * to 2^65 rooms across, so a room is placed by its BigInt distance from the
 * anchor, which stays small enough for a float wherever it matters: on screen.
 */
export type MapView = Placed<InRoom> & WithSide & Floored & { anchor: Cell };

/** A console choice overrides the floor where the corner map first appears. */
export const mapEnabled = (floor: number, choice: boolean | null): boolean =>
  choice ?? floor >= 5;

/** The most pixels a room's side may take. */
export const MOST_PIXELS = 96;

/** How far the middle may wander from its anchor, in rooms, before it is re-anchored. */
const DRIFT = 1024;

/**
 * The pixels a room's side takes when floor `n` fits a canvas of `size`
 * whole, never more than the most: the furthest a map zooms out.
 */
const wholeSide = (n: number, { width, height }: Sized): number =>
  Math.min(MOST_PIXELS, Math.min(width, height) / Number(roomsAcross(n)));

/** `side` held between floor `n` whole on a canvas of `size` and the most. */
export const sideWithin = (side: number, n: number, size: Sized): number =>
  Math.min(MOST_PIXELS, Math.max(wholeSide(n, size), side));

/** A view of `side` pixels a room, its middle at `at` in `room`. */
export const centredOn = (room: Room, at: InRoom, side: number): MapView => ({
  ...pick(room, 'n'),
  anchor: pick(room, 'x', 'y'),
  at: pick(at, 'u', 'v'),
  side,
});

/** Floor `n` whole on a canvas of `size`, its middle in the middle. */
export function wholeFloor(n: number, size: Sized): MapView {
  const across = roomsAcross(n);
  // A floor of one room has its middle inside that room; any other, on a corner.
  const middle = across / 2n;
  const off = Number(across % 2n) / 2;
  return centredOn(
    { n, x: middle, y: middle },
    { u: off, v: off },
    wholeSide(n, size),
  );
}

/** Where `room` lies on a canvas of `size` showing `view`. */
export function squareOf(
  { anchor, at, side }: MapView,
  { width, height }: Sized,
  room: Cell,
): Square {
  return {
    left: width / 2 + (Number(room.x - anchor.x) - at.u) * side,
    top: height / 2 + (Number(room.y - anchor.y) - at.v) * side,
    side,
  };
}

/** `square` grown or shrunk about its middle to a side of `side`. */
export const resized = (
  { left, top, side: was }: Square,
  side: number,
): Square => ({
  left: left - (side - was) / 2,
  top: top - (side - was) / 2,
  side,
});

/** Whether `square` touches a canvas of `size`. */
export const isShown = (
  { left, top, side }: Square,
  { width, height }: Sized,
): boolean => left + side > 0 && top + side > 0 && left < width && top < height;

/** The whole rooms of `rooms` along one axis, and what is left of it. */
const split = (rooms: number): [whole: bigint, rest: number] => {
  const whole = Math.trunc(rooms);
  return [BigInt(whole), rooms - whole];
};

/** `view` with its middle moved `dx`, `dy` pixels, re-anchored once it drifts far. */
export function panned(view: MapView, dx: number, dy: number): MapView {
  const u = view.at.u - dx / view.side;
  const v = view.at.v - dy / view.side;
  if (Math.abs(u) < DRIFT && Math.abs(v) < DRIFT) {
    return { ...view, at: { u, v } };
  }
  const [east, restU] = split(u);
  const [south, restV] = split(v);
  return {
    ...view,
    anchor: { x: view.anchor.x + east, y: view.anchor.y + south },
    at: { u: restU, v: restV },
  };
}

/**
 * `view` with its rooms `by` times as wide, the point under pixel
 * `(px, py)` of a canvas of `size` staying where it is.
 */
export function zoomed(
  view: MapView,
  by: number,
  size: Sized,
  px: number,
  py: number,
): MapView {
  const side = sideWithin(view.side * by, view.n, size);
  const dx = px - size.width / 2;
  const dy = py - size.height / 2;
  const kept = side / view.side;
  // The point `d` off the middle sits at `at + d / side`; panning by
  // `d · (1 − kept)` at the new side holds that sum.
  return panned({ ...view, side }, dx * (1 - kept), dy * (1 - kept));
}
