import type { Stance } from '../../figure';
import type { Doing, Errand } from '../../night';
import { FILL_SOUNDS, filled } from './fill';
import type { Cry } from './idle';
import { THIRST } from './thirst';
import { CATS_WAYS } from './ways';

/** Each thing it does the same way wherever it is. */
const ANYWHERE = { ...THIRST, ...CATS_WAYS };

/** How it holds itself `t` seconds into the `lasts` an errand takes, from how it would `idle`. */
export const posedFor = (
  errand: Errand,
  idle: Stance,
  t: number,
  lasts: number,
): Stance =>
  errand.does === 'fill'
    ? filled(idle, t, errand.basin)
    : ANYWHERE[errand.does].pose(idle, t, lasts);

/** What is heard of it doing a thing. */
export const soundsOf = (does: Doing): readonly Cry[] =>
  does === 'fill' ? FILL_SOUNDS : ANYWHERE[does].sounds;
