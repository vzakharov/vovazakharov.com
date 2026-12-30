import type { Rolls } from '@/arcade/shared/rolls';

import { type Kind, type Pack, type Side, TICKS, YOU } from '../../../design';
import { FIRST_SIDES, NEXT_SIDES } from '../config/sides';

/** Whether what is after somebody goes about it as a pack: a foe does, and whatever is after the player. */
export function isPacked(kind: Kind): boolean {
  if (kind.form !== 'body') return false;
  const { drive, role } = kind;
  if (drive.do === 'chase') return role === 'foe' || drive.whom === YOU;
  return drive.do === 'stalk' || drive.do === 'statue';
}

/** How a pack goes about it, as the dice say. */
export function packBy(rolls: Rolls): Pack {
  const sides: Side[] = [rolls.weighed('first', FIRST_SIDES)];
  const many = rolls.whole('sides', 2, 4);
  for (let nth = 1; nth < many; nth += 1) {
    const left = NEXT_SIDES.filter(([side]) => !sides.includes(side));
    sides.push(rolls.weighed(`side/${String(nth)}`, left));
  }
  const standoff = rolls.whole('standoff', 3, 8);
  // One of them has to go for whoever keeps still.
  const isSteady = sides[0] === 'at' && rolls.happens('steady', 0.5);
  return {
    sides,
    standoff,
    pounce: rolls.whole('pounce', 2, Math.min(4, standoff - 1)),
    waves: isSteady
      ? null
      : {
          gather: rolls.whole('gather', 2 * TICKS, 6 * TICKS),
          rush: rolls.whole('rush', 2 * TICKS, 4 * TICKS),
        },
  };
}
