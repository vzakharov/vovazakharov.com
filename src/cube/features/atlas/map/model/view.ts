import { pick } from '@/kernel/shared/lib/collections';

import type { Cell, InRoom } from '@/cube/entities/world';

/** A canvas's size in pixels. */
export type Size = { width: number; height: number };

/**
 * What a map shows: the point at its middle, `at` in the frame of the room
 * `anchor`, and `side`, the pixels a room's side takes. A floor runs to 2^65
 * rooms across, so a room is placed by its BigInt distance from the anchor,
 * which stays small enough for a float wherever it matters: on screen.
 */
export type View = { anchor: Cell; at: InRoom; side: number };

/** A square on the canvas: its north-west corner and its side, in pixels. */
export type Square = { left: number; top: number; side: number };

/** The fewest and most pixels a room's side may take. */
export const ROOM_PIXELS = { least: 4, most: 96 } as const;

/** How far the middle may wander from its anchor, in rooms, before it is re-anchored. */
const DRIFT = 1024;

const clampSide = (side: number): number =>
  Math.min(ROOM_PIXELS.most, Math.max(ROOM_PIXELS.least, side));

/** A view of `side` pixels a room, its middle at `at` in `room`. */
export const centredOn = (room: Cell, at: InRoom, side: number): View => ({
  anchor: pick(room, 'x', 'y'),
  at: pick(at, 'u', 'v'),
  side: clampSide(side),
});

/** Where `room` lies on a canvas of `size` showing `view`. */
export function squareOf(
  { anchor, at, side }: View,
  { width, height }: Size,
  room: Cell,
): Square {
  return {
    left: width / 2 + (Number(room.x - anchor.x) - at.u) * side,
    top: height / 2 + (Number(room.y - anchor.y) - at.v) * side,
    side,
  };
}

/** Whether `square` touches a canvas of `size`. */
export const isShown = (
  { left, top, side }: Square,
  { width, height }: Size,
): boolean => left + side > 0 && top + side > 0 && left < width && top < height;

/** The whole rooms of `rooms` along one axis, and what is left of it. */
const split = (rooms: number): [whole: bigint, rest: number] => {
  const whole = Math.trunc(rooms);
  return [BigInt(whole), rooms - whole];
};

/** `view` with its middle moved `dx`, `dy` pixels, re-anchored once it drifts far. */
export function panned(view: View, dx: number, dy: number): View {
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

/** The share of the canvas a framed floor fills, the rest left as a margin. */
const FRAMED = 0.9;

const least = (a: bigint, b: bigint): bigint => (a < b ? a : b);
const most = (a: bigint, b: bigint): bigint => (a > b ? a : b);

/**
 * The view fitting every room of `rooms` on a canvas of `size`, centred on
 * their bounds, or null for none; past the smallest room the bounds may
 * overflow it.
 */
export function framing(rooms: Iterable<Cell>, size: Size): View | null {
  const [first, ...rest] = rooms;
  if (first === undefined) return null;
  let west = first.x;
  let east = first.x;
  let north = first.y;
  let south = first.y;
  for (const { x, y } of rest) {
    west = least(west, x);
    east = most(east, x);
    north = least(north, y);
    south = most(south, y);
  }
  const across = Number(east - west) + 1;
  const down = Number(south - north) + 1;
  const [eastward, u] = split(across / 2);
  const [southward, v] = split(down / 2);
  return centredOn(
    { x: west + eastward, y: north + southward },
    { u, v },
    Math.min(size.width / across, size.height / down) * FRAMED,
  );
}

/**
 * `view` with its rooms `by` times as wide, the point under pixel
 * `(px, py)` of a canvas of `size` staying where it is.
 */
export function zoomed(
  view: View,
  by: number,
  size: Size,
  px: number,
  py: number,
): View {
  const side = clampSide(view.side * by);
  const dx = px - size.width / 2;
  const dy = py - size.height / 2;
  const kept = side / view.side;
  // The point `d` off the middle sits at `at + d / side`; panning by
  // `d · (1 − kept)` at the new side holds that sum.
  return panned({ ...view, side }, dx * (1 - kept), dy * (1 - kept));
}
