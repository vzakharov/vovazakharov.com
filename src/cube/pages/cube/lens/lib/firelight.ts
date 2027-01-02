import { placed, type Room } from '@/cube/entities/world';
import type { Firelight } from '@/cube/features/happenings';

/**
 * One fire as the shaders take it: where it is in the eye's frame, and how
 * strong, 0 for none.
 */
export type LitFrom = readonly [x: number, y: number, z: number, w: number];

/** A frame that a fire may light. */
export type Firelit = { fire: LitFrom };

const UNLIT: LitFrom = [0, 0, 0, 0];

/**
 * Of `fires`, the one lighting the eye's room, `frame`, the most, by what it
 * gives when it does not flicker: two alike would else take turns, and the
 * light jump between them.
 */
export function litFrom(frame: Room, fires: readonly Firelight[]): LitFrom {
  let brightest = UNLIT;
  let most = 0;
  for (const { hangs: at, shines, flickers, room } of fires) {
    const { origin, roomSide } = placed(frame, room);
    const x = origin[0] + at[0] * roomSide;
    const y = origin[1] + at[1] * roomSide;
    const z = origin[2] + at[2] * roomSide;
    const comes = shines / (0.1 + Math.hypot(x - 0.5, y, z - 0.5) ** 2);
    if (comes > most) {
      most = comes;
      brightest = [x, y, z, shines * flickers * roomSide];
    }
  }
  return brightest;
}
