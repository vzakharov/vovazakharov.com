import type { CSSProperties } from 'react';

import { rollsOf } from '@/arcade/shared/rolls';

import {
  type Board,
  CLADDING,
  EDGINGS,
  PAINTINGS,
  PLASTICS,
} from '../config/paints';
import { sideArt } from './art';

/** How sound gets out of a cabinet. */
const GRILLES = ['slots', 'holes', 'mesh'] as const;

export type Slotted = {
  /** How many slots a machine's door takes coins by. */
  slots: 1 | 2;
};

/** What a style sheet asks for by name, with the rest of a style. */
export type Look = CSSProperties &
  Readonly<Record<`--${string}`, string | number | undefined>>;

/** What one cabinet has of its own, whatever game is in it. */
export type Trim = Slotted & {
  cladding: Board;
  grille: (typeof GRILLES)[number];
  /** Its paints and its print, as its style sheet asks for them. */
  style: Look;
};

/** What the cabinet of the machine at `number` is like, the same for every visitor. */
export function trimOf(number: string): Trim {
  const rolls = rollsOf(number).under('cabinet');
  const paints = rolls.among('paints', PAINTINGS);
  const [a, b, c, d, ground] = paints;
  const cladding = rolls.weighed<Board>('board', [
    ['black', 6],
    ['navy', 2],
    ['oxblood', 2],
    ['bottle', 1],
    ['wood', 3],
  ]);
  const ball = rolls.among('ball', PLASTICS);
  return {
    cladding,
    grille: rolls.among('grille', GRILLES),
    slots: rolls.happens('slots', 0.6) ? 2 : 1,
    style: {
      '--a': a,
      '--b': b,
      '--c': c,
      '--d': d,
      '--ground': ground,
      '--board': CLADDING[cladding],
      '--strip': rolls.happens('strip', 0.4)
        ? b
        : rolls.among('strips', EDGINGS),
      '--ball': ball,
      '--cap': rolls.among(
        'cap',
        PLASTICS.filter((plastic) => plastic !== ball),
      ),
      '--art': sideArt(rolls.under('art'), paints),
    },
  };
}
