import type { Shape } from '../../shape';

/**
 * A picture reaching about 1 each way from its middle, in the three inks it is
 * pressed in, one over the other.
 */
export type Emblem = { figure: Shape; accent: Shape; detail: Shape };
