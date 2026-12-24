import { FOV_Y } from '@/cube/shared/lib/body';
import {
  lookingOut,
  type Pose,
  type Posed,
  type Suite,
} from '@/cube/entities/world';
import { cctvEye, cctvOver } from '@/cube/features/decor';
import { plantedWalls } from '@/cube/features/player';

import { isOnCctv } from './on-cctv';

/**
 * How a picture of somebody's rooms is taken: from `pose` at rest, and as `turned` has
 * it `seconds` past the epoch, `fov` radians of it from top to bottom.
 */
export type Take = Posed & {
  turned: (seconds: number) => Pose;
  fov: number;
  /** Whether a camera hung in the world takes it, and not an eye that is not there. */
  isFootage: boolean;
};

/** Something pictured. */
export type Taken = { take: Take };

/** A camera sees wider than an eye. */
const CCTV_FOV = (84 * Math.PI) / 180;

/** How far to either side of its way out the eye turns, in radians: the opening stays in the picture. */
const TURNS = 0.35;
/** The seconds it takes there and back. */
const TURNS_IN = 28;

/** The picture of `suite`: the footage of the camera over it, or, where none hangs, the view out of it. */
export function takeOf(suite: Suite): Take {
  const cctv = isOnCctv() ? cctvOver(plantedWalls, suite) : null;
  if (cctv !== null) {
    return {
      pose: cctvEye(cctv, 0),
      turned: (seconds) => cctvEye(cctv, seconds),
      fov: CCTV_FOV,
      isFootage: true,
    };
  }
  const pose = lookingOut(plantedWalls, suite);
  return {
    pose,
    turned: (seconds) => ({
      ...pose,
      yaw: pose.yaw + TURNS * Math.sin((2 * Math.PI * seconds) / TURNS_IN),
    }),
    fov: FOV_Y,
    isFootage: false,
  };
}
