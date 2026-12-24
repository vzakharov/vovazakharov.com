import type { WithSource } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import { LAYERS, NEURONS } from '../config/settings';
import { BRAIN, netRolls } from './rolls';

export type WithStrands = { strands: number };

/** A wire of one or more strands from a neuron to one in the next column, both by their place in it. */
export type Wire = WithSource &
  WithStrands & {
    target: number;
    /** The strands it would have if the race had taught the brain nothing. */
    untaught: number;
  };

/** The outermost strand of a wire, counted from its middle. */
export const edgeOf = ({ strands }: WithStrands): number => (strands - 1) / 2;

/** Adds a wire no lesson changes, or thickens the one already there. */
export function lay(
  wires: Wire[],
  source: number,
  target: number,
  strands: number,
) {
  const laid = wires.find((w) => w.source === source && w.target === target);
  const thick = Math.max(laid?.strands ?? 0, strands);
  if (laid) Object.assign(laid, { strands: thick, untaught: thick });
  else wires.push({ source, target, strands, untaught: strands });
}

const rolled = netRolls(BRAIN);

/**
 * Where the neurons of each layer stand, the same in every race. `x` is how far
 * one is from the middle of its column, in layers, and `y` how far down the
 * track, 0 to 1.
 */
export const NEURON_PLACES: ReadonlyArray<readonly Point[]> = Array.from(
  { length: LAYERS },
  (_, layer) =>
    Array.from({ length: NEURONS }, (__, neuron) => {
      const { x, y } = rolled.neurons.at({ layer, neuron });
      return { x, y: (neuron + 0.5) / NEURONS + y };
    }),
);
