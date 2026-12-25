import type {
  WithKey,
  WithNumber,
  WithProgress,
} from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Row } from '@/arcade/shared/scores';
import type { WithGlyphs } from '@/arcade/features/picture';

import type { Known } from '../../holding';
import type { Moment } from './moment';

/**
 * What a machine shows while its game is looked for: `number` is what it is
 * rolled from, `progress` how much of the search is over as far as the glass
 * lets on.
 */
type Booting = WithNumber & WithProgress;

/** What has been scored at a machine, its own rolled names aside. */
export type Scored = {
  /** What players put on it. */
  recorded: readonly Row[];
  /** The best score of whoever asks; null for none. */
  best: number | null;
};

/** What there is to paint of a machine. */
type Paint =
  | { paint: 'marquee' }
  | { paint: 'boot'; moment: Moment; booting: Booting }
  | (Scored & { paint: 'idle'; moment: Moment });

/** What a machine's pictures are known by; `glyphs` is what it is lettered in, null for Latin. */
export type Tagged = WithKey & WithGlyphs;

/** A picture somebody wants of a machine. */
export type Wanted = Tagged & Paint;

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
