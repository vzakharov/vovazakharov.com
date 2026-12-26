import type { Control, Pull } from '../model/design';

const FALLERS = ['run', 'flap', 'drop'] as const satisfies readonly Control[];

/** The ways of steering that fall as things do, and stand on what holds them up. */
export type Faller = (typeof FALLERS)[number];

export const isFaller = (control: Control): control is Faller =>
  new Set<Control>(FALLERS).has(control);

/** Whether the pull goes to a point, or away from it, and not the same way everywhere. */
export const isToPoint = (pull: Pull): boolean =>
  pull === 'centre' || pull === 'out' || pull === 'player';

/** Whether whatever falls, if anything does, begins by going straight down. */
export const isPlumb = (pull: Pull): boolean =>
  pull === 'none' || pull === 'down';
