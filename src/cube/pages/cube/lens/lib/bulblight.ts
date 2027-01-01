import type { LitFrom } from './firelight';

/**
 * A frame that the bulbs of a tunnel may light: each as the shaders take it,
 * nearest first, a station's lamps at the mouth of one with their strength
 * below 0.
 */
export type Bulblit = { bulbs: readonly LitFrom[] };
