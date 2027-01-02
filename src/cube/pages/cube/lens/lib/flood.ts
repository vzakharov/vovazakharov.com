import { hex, linear, type Rgb } from '@/cube/shared/lib/colour';
import { CORNERS, placed, type Room, type Vec3 } from '@/cube/entities/world';
import type { Flooding, Waterlined } from '@/cube/features/happenings';

/** The water standing in a room in view, null where none does. */
export type Flooded = { flooded: Flooding | null };

/**
 * It as the shaders take it: how high it stands, in sides, the north-west
 * corner of the floor it stands on and that floor's side, in the eye's frame,
 * its colour as light, and a bit for each corner a slanted wall cuts off, the
 * lowest for the first of `CORNERS`.
 */
export type FloodFrom = Waterlined & {
  northWest: Vec3;
  floorSide: number;
  dyeLight: Rgb;
  cuts: number;
};

/** The water standing in a room in view as the shaders take it, null where none does. */
export type WithFlood = { flood: FloodFrom | null };

/** `flooded` seen from the eye's room, `frame`. */
export function floodFrom(
  frame: Room,
  flooded: Flooding | null,
): FloodFrom | null {
  if (flooded === null) return null;
  const { setting, waterline, dye } = flooded;
  const { origin: northWest, roomSide: floorSide } = placed(
    frame,
    setting.room,
  );
  const cuts = CORNERS.reduce<number>(
    (bits, at) => bits + (setting.cuts[at] ? 2 ** at : 0),
    0,
  );
  return { northWest, floorSide, dyeLight: linear(hex(dye)), waterline, cuts };
}
