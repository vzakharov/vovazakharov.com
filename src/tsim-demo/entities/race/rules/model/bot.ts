import { LAYERS } from '../config/settings';
import { most, sure } from './chance';
import type { Race } from './race-state';
import { jump, turnBack, whim } from './riding';
import { choiceAhead } from './steering';
import { down, layerOf, leaving, standing } from './track';
import { busyness } from './traffic';

/** Where a bot heads at each neuron: the busiest one ahead, the quietest, or any. */
type Taste = 'busiest' | 'quietest' | 'any';

/** How near a spike has to be for a bot to jump, in layers, riding on and riding back. */
const JUMP_AT = 0.066;
const JUMP_BACK_AT = 0.117;

/** Plays for you: call it before every tick. It jumps over whatever is in its way and turns back when a neuron keeps it waiting for `patience` seconds. */
export function play(race: Race, taste: Taste, patience = Infinity) {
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
    const { target } = most(wires, (wire) => worth(wire.target));
    steering.aim = down(race, sure(ends[target]));
  }
  const near = spikes.some((spike) => {
    const gap = (spike.along - you.along) * (you.goingBack ? -1 : 1);
    return (
      !spike.caughtBy &&
      spike.wire === you.wire &&
      spike.column === you.column &&
      Math.abs(spike.offMiddle - you.offMiddle) < 0.6 &&
      gap > 0 &&
      gap < (you.goingBack ? JUMP_BACK_AT : JUMP_AT)
    );
  });
  if (near && !you.eager && !you.leap) jump(you);
  if (you.waited > patience) turnBack(you);
}
