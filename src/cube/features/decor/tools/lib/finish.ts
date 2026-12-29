import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import type { Surface } from '@/cube/shared/lib/surface';
import { type Quad, times, type Vec3 } from '@/cube/entities/world';

import { moved } from '../../place';
import type { Tools } from './tools';

/** The paints of a restroom's fittings and of clocks. */
export const PORCELAIN = 0xf4_f3_ec;
export const PLATED = 0xc4_c8_cc;
export const BRUSHED = 0x8c_90_92;
export const JET = 0x14_15_17;

/** How far off what it is on each layer of paint lies, in metres, clear of depth fighting. */
export const LAYER = 0.001;

/** `quads` moved `by` metres after a turn by `angle` about their upright. */
export const shifted = (
  quads: readonly Quad[],
  by: Vec3,
  angle?: number,
): Quad[] => moved(quads, times(by, 1 / ROOM_METRES), angle);

/** A point on something's front: across it and up it, in metres. */
export type OnFront = readonly [number, number];

/** A straight stroke between two points of something's front, `wide` across and `z` out of the wall. */
export function painted(
  { sheet }: Tools,
  [[x, y], [toX, toY]]: readonly [OnFront, OnFront],
  [wide, z]: readonly [number, number],
  surface: Surface,
  paint: number,
): Quad[] {
  const half = wide / 2 / Math.hypot(toX - x, toY - y);
  const [aside, up] = [(y - toY) * half, (toX - x) * half];
  return sheet(
    [
      [x - aside, y - up, z],
      [toX - aside, toY - up, z],
      [toX + aside, toY + up, z],
      [x + aside, y + up, z],
    ],
    surface,
    paint,
  );
}
