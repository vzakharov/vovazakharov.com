import type { Ranged } from '@/kernel/shared/typings';

import { PIECES } from '../../band';
import type { Drumming } from '../../grooves';
import type { Pen } from './bars';

/** What a letter of a rhythm asks for: how hard, and how many times over. */
const STRIKES: Partial<Record<string, readonly [hard: number, times: number]>> =
  { X: [1, 1], x: [0.7, 1], '-': [0.32, 1], 2: [0.6, 2], 3: [0.55, 3] };

/** What is struck in a bar of a song, the `bar`th; `fill` takes the place of the rhythm from its middle on. */
type Bar = { nthBar: number; rhythm: Drumming; fill: Drumming | null };

/** A bar of drums. */
export function drummed(
  { barSteps, strikes }: Pen,
  { nthBar, rhythm, fill }: Bar,
): void {
  const begins = nthBar * barSteps;
  const struck = (drumming: Drumming, { from, to }: Ranged): void => {
    for (const piece of PIECES) {
      const strokes = drumming[piece] ?? '';
      // Strokes longer than a bar go on into the next.
      const offset = begins % Math.max(1, strokes.length);
      for (let at = from; at < to; at += 1) {
        const [hard, times] = STRIKES[strokes[offset + at] ?? '.'] ?? [0, 0];
        for (let nth = 0; nth < times; nth += 1) {
          strikes(piece, begins + at + nth / times, hard);
        }
      }
    }
  };
  const half = Math.floor(barSteps / 2);
  struck(rhythm, { from: 0, to: fill === null ? barSteps : half });
  if (fill !== null) struck(fill, { from: half, to: barSteps });
}
