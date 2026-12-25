import type { WithKey, WithNumber } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Glyphs } from '@/arcade/features/picture';

import type { Known } from './held';
import type { Moment } from './moment';

/** What a machine shows while its game is looked for: `number` is what it is rolled from. */
export type Booting = WithNumber & {
  /** How much of the search is over as far as the glass lets on, from 0 to 1. */
  done: number;
};

/** What there is to paint of a machine. */
type Paint =
  | { paint: 'marquee' }
  | { paint: 'boot'; moment: Moment; booting: Booting }
  /** `best` is the best score of whoever asks; null for none. */
  | { paint: 'idle'; moment: Moment; best: number | null };

/** A picture somebody wants of a machine; `glyphs` is what it is lettered in, null for Latin. */
export type Wanted = WithKey & { glyphs: Glyphs | null } & Paint;

/** What the page asks the painter, who works beside it so that no frame waits for a picture. */
export type PaintAsk = Wanted & {
  /** What has been found out of the machine since it was last asked for; null for nothing. */
  news: Known | null;
  /** A glass to paint on, which goes there and comes back. */
  onto: Glass;
};

export type Painted =
  | (WithKey & { painted: Glass; paint: Paint['paint'] })
  | { failed: string };
