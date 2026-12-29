import type { Act } from './cat-in-a-mug-idle';
import type { Doing } from './cat-in-a-mug-night';
import { THIRST } from './cat-in-a-mug-thirst';
import { CATS_WAYS } from './cat-in-a-mug-ways';

/** Each thing it does. */
export const MUG_ACTS: Readonly<Record<Doing, Act>> = {
  ...THIRST,
  ...CATS_WAYS,
  wait: { pose: (idle) => idle, sounds: [] },
};
