import { rollsOf } from '@/arcade/shared/rolls';

import { type Board, BOARDS, PLASTICS, PRINTS, STRIPS } from '../config/paints';
import { sideArt } from './art';

/** How sound gets out of a cabinet. */
const GRILLES = ['slots', 'holes', 'mesh'] as const;

/** What one cabinet has of its own, whatever game is in it. */
export type Trim = {
  board: Board;
  grille: (typeof GRILLES)[number];
  /** How many slots its door takes coins by. */
  slots: 1 | 2;
  /** Its paints and its print, as its style sheet asks for them. */
  style: Readonly<Record<`--${string}`, string>>;
};

/** What the cabinet of the machine at `number` is like, the same for every visitor. */
export function trimOf(number: string): Trim {
  const rolls = rollsOf(number).under('cabinet');
  const paints = rolls.among('paints', PRINTS);
  const [a, b, c, d, ground] = paints;
  const board = rolls.weighed<Board>('board', [
    ['black', 6],
    ['navy', 2],
    ['oxblood', 2],
    ['bottle', 1],
    ['wood', 3],
  ]);
  const ball = rolls.among('ball', PLASTICS);
  return {
    board,
    grille: rolls.among('grille', GRILLES),
    slots: rolls.happens('slots', 0.6) ? 2 : 1,
    style: {
      '--a': a,
      '--b': b,
      '--c': c,
      '--d': d,
      '--ground': ground,
      '--board': BOARDS[board],
      '--strip': rolls.happens('strip', 0.4)
        ? b
        : rolls.among('strips', STRIPS),
      '--ball': ball,
      '--cap': rolls.among(
        'cap',
        PLASTICS.filter((plastic) => plastic !== ball),
      ),
      '--art': sideArt(rolls.under('art'), paints),
    },
  };
}
