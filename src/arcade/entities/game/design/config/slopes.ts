import type { Control, Pull } from '../model/design';

/** The ways of steering that fall as things do, and stand on what holds them up. */
const FALLERS: ReadonlySet<Control> = new Set(['run', 'flap', 'drop']);

export const isFaller = (control: Control): boolean => FALLERS.has(control);

/** Whether the pull goes to a point, or away from it, and not the same way everywhere. */
export const isToPoint = (pull: Pull): boolean =>
  pull === 'centre' || pull === 'out' || pull === 'player';
