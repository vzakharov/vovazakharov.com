import type { WithEye } from '@/gpu/shared/view';

import type { Gazing, Pose } from './pose';

/** `roll` is radians the head is tipped clockwise about its gaze. */
export type Tipped = { roll: number };

/** An eye outside the cube: where it is in the world frame, in metres, and its gaze. */
export type Outside = Gazing & WithEye & Tipped;

/** Where an eye is: in a room of the cube, or outside it. */
export type Whereabouts = Pose | Outside;

export const isOutside = (at: Whereabouts): at is Outside => 'eye' in at;
