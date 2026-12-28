import { ROOM_METRES } from '@/cube/shared/lib/room-shape';
import { type Quad, times, type Vec3 } from '@/cube/entities/world';

import { moved } from '../../place';

/** The paints a restroom's fittings share. */
export const PORCELAIN = 0xf4_f3_ec;
export const PLATED = 0xc4_c8_cc;
export const BRUSHED = 0x8c_90_92;
export const JET = 0x14_15_17;

/** `quads` moved `by` metres after a turn by `angle` about their upright. */
export const shifted = (
  quads: readonly Quad[],
  by: Vec3,
  angle?: number,
): Quad[] => moved(quads, times(by, 1 / ROOM_METRES), angle);
