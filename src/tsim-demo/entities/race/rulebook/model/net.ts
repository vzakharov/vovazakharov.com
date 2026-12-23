import type { WithSource } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';
import type { Point } from '@/scene/shared/lib/plane';

import { LAYERS, NEURONS } from '../config/settings';
import { sure } from './chance';
import { BRAIN, netRolls } from './rolls';

/** How many times more often than at first a neuron fires, after the runs that came through it. */
export type Worn = { worn: number };

/**
 * `x` is how far it stands from the middle of its column, in layers, and `y` how
 * far down the track, 0 to 1. `base` is how often it fires, in shares of the
 * usual rate, and `heat` how busy it has lately been.
 */
export type Neuron = Point & Worn & { base: number; heat: number };

export type WithStrands = { strands: number };

/** A wire of one or more strands from a neuron to one in the next column, both by their place in it. */
export type Wire = WithSource & WithStrands & { target: number };

/** The outermost strand of a wire, counted from its middle. */
export const edgeOf = ({ strands }: WithStrands): number => (strands - 1) / 2;

export type Net = {
  layers: Neuron[][];
  /** The wires out of each layer but the last. */
  wiring: Wire[][];
};

/** One neuron per layer, each a `step` of 0, 1 or 2 on from the last: one place up, level or down. */
function road(start: number, step: (layer: number) => number): number[] {
  let at = start;
  return Array.from({ length: LAYERS }, (_, layer) => {
    const was = at;
    at = clamp(at + step(layer) - 1, 0, NEURONS - 1);
    return was;
  });
}

/** Adds a wire, or thickens the one already there. */
export function lay(
  wires: Wire[],
  source: number,
  target: number,
  strands: number,
) {
  const laid = wires.find((w) => w.source === source && w.target === target);
  if (laid) laid.strands = Math.max(laid.strands, strands);
  else wires.push({ source, target, strands });
}

/** The net, the same on every call: a sketch with one main road and one side road. */
export function buildNet(brain = BRAIN): Net {
  const rolled = netRolls(brain);
  const layers = Array.from({ length: LAYERS }, (_, layer) =>
    Array.from({ length: NEURONS }, (__, neuron) => {
      const { x, y } = rolled.neurons.at({ layer, neuron });
      return {
        x,
        y: (neuron + 0.5) / NEURONS + y,
        base: 0.4,
        worn: 1,
        heat: 0.4,
      };
    }),
  );
  const main = road(2, (layer) => rolled.roads.at('main').at({ layer }));
  const side = road(4, (layer) => rolled.roads.at('side').at({ layer }));
  for (const [route, base] of [
    [side, 0.75],
    [main, 1.15],
  ] as const) {
    for (const [layer, i] of route.entries()) {
      const neuron = sure(layers[layer]?.[i]);
      neuron.base = base;
      neuron.heat = base;
    }
  }
  const wiring = Array.from({ length: LAYERS - 1 }, (_, layer) => {
    const wires: Wire[] = [];
    lay(wires, sure(main[layer]), sure(main[layer + 1]), 5);
    lay(wires, sure(side[layer]), sure(side[layer + 1]), 3);
    for (let i = 0; i < NEURONS; i += 1) {
      const { near, thick, far } = rolled.wires.at({ layer, neuron: i });
      const [first, second] = [i - 1, i, i + 1]
        .filter((target) => target >= 0 && target < NEURONS)
        .toSorted((a, b) => near.at({ target: a }) - near.at({ target: b }));
      lay(wires, i, sure(first), thick < 0.4 ? 2 : 1);
      lay(wires, i, sure(second), 1);
      if (far < 0.16) lay(wires, i, (i + 3) % NEURONS, 1);
    }
    for (let i = 0; i < NEURONS; i += 1) {
      if (!wires.some((w) => w.target === i)) lay(wires, i, i, 1);
    }
    return wires;
  });
  return { layers, wiring };
}
