import { diceOf, rollsUnder } from './chance';
import type { Line } from './line';
import { breath, flat, voiced } from './vocal';

/** What it says as the water puts it out: the only thing it ever enjoys. */
export const reliefFor = (seed: number): Line => {
  const dice = rollsUnder(diceOf(seed), 'relief');
  return flat({
    text: 'ooh… aah…',
    phones: [
      voiced('uw', [4, 9], 0.45, { loud: 0.7, ease: 0.08 }),
      breath(0.3, 0.6, 0.08),
      voiced('aa', [7, -4 - 3 * dice('depth')], 1.4 + 0.5 * dice('long'), {
        loud: 0.8,
        ease: 0.3,
      }),
      breath(1, 0.7, 0.3),
    ],
  });
};
