import {
  type Pose,
  type Posed,
  roomKey,
  type Suite,
} from '@/cube/entities/world';
import { type Cctv, cctvEye, cctvOver } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

/** How the footage of somebody's rooms is taken: from `pose` at rest, and as `turned` has it `seconds` past the epoch. */
export type Take = Posed & { turned: (seconds: number) => Pose };

/** Something pictured. */
export type Taken = { take: Take };

/** The footage `cctv` takes. */
export const takeBy = (cctv: Cctv): Take => ({
  pose: cctvEye(cctv, 0),
  turned: (seconds) => cctvEye(cctv, seconds),
});

/** The footage of `suite`, by the camera that hangs over it. */
export function takeOf(suite: Suite): Take {
  const cctv = cctvOver(plantedWalls, suite);
  if (cctv === null) {
    throw new Error(`No camera hangs over ${roomKey(suite[0])}`);
  }
  return takeBy(cctv);
}
