import { METRO_FLOOR } from '@/cube/entities/world';

import { letteredBoard } from '../../../boards';
import type { Painted } from '../../../mesh';

const BLIND = [0.02, 0.02, 0.022] as const;
const SIGN_LETTERS = [0.96, 0.9, 0.72] as const;

/** How many pixels tall a train's signs are together: where it goes over whose the cab is, as `carriages` has them. */
const TALL = 128;

/** What a train for `signed` is lettered with. */
export const trainSign = (signed: string): Painted => ({
  id: `train for ${signed}`,
  image: () => {
    const { canvas, write } = letteredBoard(
      METRO_FLOOR,
      `train for ${signed}`,
      BLIND,
      BLIND,
      TALL,
    );
    write(signed, 62, SIGN_LETTERS, 0.375);
    write('DRIVER', 20, SIGN_LETTERS, 0.875);
    return canvas;
  },
});
