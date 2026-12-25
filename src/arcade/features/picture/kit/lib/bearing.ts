import { type Design, type KindId, YOU } from '@/arcade/entities/game';

import type { Bearing } from '../../sprites';

/**
 * What meeting one of a kind is to the player, as `design` has it: harm where
 * it may cost a life, whatever else comes of it; neither harm nor gain where
 * that hangs on its hue, which is seen by itself.
 */
export function bearingOf({ kinds, rules }: Design, id: KindId): Bearing {
  if (id === YOU) return 'you';
  let isWanted = false;
  let isHarmful = false;
  for (const { a, b, does, terms } of rules) {
    const own =
      a === YOU && b === id ? 'a' : b === YOU && a === id ? 'b' : null;
    if (own === null) continue;
    if (terms === 'same-hue' || terms === 'other-hue') return 'else';
    const isHarm = does.some(
      (effect) =>
        effect.do === 'cost' || (effect.do === 'end' && effect.to === own),
    );
    if (isHarm) isHarmful = true;
    else isWanted = true;
  }
  if (isHarmful) return 'harm';
  const role = kinds[id]?.role;
  const isGood = role === 'quarry' || role === 'supply';
  return isGood && isWanted ? 'want' : 'else';
}
