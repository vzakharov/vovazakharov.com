import type { Rgb } from '../../colour';
import { CHIPS, type WithMonitor } from '../../hardware';
import { kitOf } from '../../kit';
import type { Machine } from '../../machine';
import { glowOf } from './develop';

/** What of a machine's look its cabinet, its shader and its sound may go by. */
export type Guise = WithMonitor & {
  /** The colour its glass throws on what is near, from 0 to 255 a gun. */
  glow: Rgb;
  /** How many dots its hardware has across and down, whatever glass it is painted on. */
  dots: readonly [number, number];
};

/** Costs as much as a picture does to begin with: to be asked once a machine. */
export function guiseOf(machine: Machine): Guise {
  const kit = kitOf(machine);
  const { monitor, wide, tall } = CHIPS[kit.chip];
  return { monitor, glow: glowOf(kit), dots: [wide, tall] };
}
