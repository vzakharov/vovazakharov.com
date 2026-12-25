import { type Machine } from '../../machine';
import type { Rgb } from '../../colour';
import { CHIPS, type Monitor } from '../../hardware';
import { kitOf } from '../../kit';
import { glowOf } from './develop';

/** What of a machine's look its cabinet, its shader and its sound may go by. */
export type Look = {
  monitor: Monitor;
  /** The colour its glass throws on what is near, from 0 to 255 a gun. */
  glow: Rgb;
  /** How many dots its hardware has across and down, whatever glass it is painted on. */
  dots: readonly [number, number];
};

/** Costs as much as a picture does to begin with: to be asked once a machine. */
export function lookOf(machine: Machine): Look {
  const kit = kitOf(machine);
  const { monitor, wide, tall } = CHIPS[kit.chip];
  return { monitor, glow: glowOf(kit), dots: [wide, tall] };
}
