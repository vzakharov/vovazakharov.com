<<<<<<< HEAD
import type { WithEye } from '@/nature/shared/lib/seen';
=======
import type { WithEye } from '@/gpu/shared/view';
>>>>>>> ac0b87e85c0efc76de07ce43248f0490204d708e

import type { Gazing, Pose } from './pose';

/**
 * An eye outside the cube: where it is in the world frame, in metres, and its
 * gaze, with `roll`, radians the head is tipped clockwise about that gaze.
 */
export type Outside = Gazing & WithEye & { roll: number };

/** Where an eye is: in a room of the cube, or outside it. */
export type Whereabouts = Pose | Outside;

export const isOutside = (at: Whereabouts): at is Outside => 'eye' in at;
