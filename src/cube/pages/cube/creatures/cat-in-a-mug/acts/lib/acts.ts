import type { Doing } from '../../night';
import type { Act } from './idle';
import { THIRST } from './thirst';
import { CATS_WAYS } from './ways';

/** Each thing it does. */
export const MUG_ACTS: Readonly<Record<Doing, Act>> = {
  ...THIRST,
  ...CATS_WAYS,
  wait: { pose: (idle) => idle, sounds: [] },
};
