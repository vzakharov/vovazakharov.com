import { LAYERS } from '../config/settings';
import { most, sure } from './chance';
import type { Race } from './race-state';
import { jump, sharesStrand, whim } from './riding';
import { choiceAhead } from './steering';
import { down, layerOf, leaving, standing } from './track';
import { busyness } from './traffic';

/** Where a bot heads at each neuron: the busiest one ahead, the quietest, or any. */
export type WithTaste = { taste: 'busiest' | 'quietest' | 'any' };

/** How near a spike has to be for a bot to jump, in layers. */
const JUMP_AT = 0.066;

/** Plays for you: call it before every tick. It steers by its taste and jumps over whatever is in its way. */
export function play(race: Race, taste: WithTaste['taste']) {
  const { you, steering, view, spikes } = race;
  const { column, source } = choiceAhead(race);
  const ends = standing(race, column + 1);
  if (layerOf(column) === LAYERS || taste === 'any') {
    if (you.along < 0.05) {
      steering.aim = view.trackTop + whim(race, you) * view.trackDown;
    }
  } else {
    const sign = taste === 'busiest' ? 1 : -1;
    const worth = (target: number) => sign * busyness(race, column + 1, target);
    const wires = leaving(race, column, source);
    // Nothing leads on from a full stop.
    if (wires.length > 0) {
      const { target } = most(wires, (wire) => worth(wire.target));
      steering.aim = down(race, sure(ends[target]));
    }
  }
  const near = spikes.some((spike) => {
    const gap = spike.along - you.along;
    return sharesStrand(you, spike) && gap > 0 && gap < JUMP_AT;
  });
  if (near && !you.eager && !you.leap) jump(you);
}
