import type { Glass } from '@/arcade/shared/glass';
import { PAD } from '@/arcade/entities/game';

import { PAGE_STANDS } from '../../screens';
import type { Picture } from './picture';

/** The cards of several pictures as the pages of one. */
export type Leaflet = {
  /** Paints the page whose turn it is `seconds` after the first came up. */
  paint: (glass: Glass, foot: string, seconds: number) => void;
  /** Hears the panel, `PAD`'s bits, at each tick: a new press to either side turns a page before its time. */
  hear: (input: number, seconds: number) => void;
};

const ON = PAD.right | PAD.down;
const BACK = PAD.left | PAD.up;

export function leafletOf(pictures: readonly Picture[]): Leaflet {
  let altogether = 0;
  const parts = pictures.map((picture) => {
    const before = altogether;
    altogether += picture.cardPages;
    return { picture, before };
  });
  const lasts = altogether * PAGE_STANDS;
  /** Seconds the pages are ahead of the clock for having been turned by hand. */
  let ahead = 0;
  let held = ~0;
  const at = (seconds: number): number => (seconds + ahead) % lasts;
  return {
    paint: (glass, foot, seconds) => {
      const now = at(seconds);
      const part = parts.findLast(({ before }) => before * PAGE_STANDS <= now);
      if (part === undefined) return;
      const { picture, before } = part;
      const own = now - before * PAGE_STANDS;
      const among = { before, altogether };
      picture.paint({ show: 'card', foot, seconds: own, among }, glass);
    },
    hear: (input, seconds) => {
      const fresh = input & ~held;
      held = input;
      const gone = at(seconds) % PAGE_STANDS;
      if ((fresh & ON) !== 0) ahead += PAGE_STANDS - gone;
      else if ((fresh & BACK) !== 0) ahead += lasts - PAGE_STANDS - gone;
    },
  };
}
