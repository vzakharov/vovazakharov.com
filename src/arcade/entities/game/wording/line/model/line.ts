import type { Saying } from '@/kernel/shared/typings';

import type { KindId } from '../../../design';

/** What a card draws where no thing stands for it. */
export type Sign =
  /** The stick pushed. */
  | 'stick'
  /** The button pressed. */
  | 'button'
  /** The two on either side come together. */
  | 'meets'
  /** The first comes down on the second. */
  | 'above'
  /** The first comes at the back of the second. */
  | 'behind'
  /** The first runs into the second in a dash; by itself, the dash. */
  | 'dash'
  /** The two meet, being of one colour; by itself, a change of colour. */
  | 'colour'
  /** What follows is what comes of it. */
  | 'gives'
  /** It is no more. */
  | 'gone'
  /** Every one of what follows. */
  | 'all'
  /** Several of what follows; twice over, too many. */
  | 'many'
  /** The first goes after the second. */
  | 'after'
  /** The first goes away from the second. */
  | 'away'
  /** What stands before it goes, or is, on that side. */
  | 'left'
  | 'right'
  | 'together'
  /** Walled in. */
  | 'shut'
  /** One after another, as they light up. */
  | 'order'
  /** The end of the board. */
  | 'edge'
  | 'falls'
  /** Somewhere else at once. */
  | 'warp'
  /** Held where it is. */
  | 'still'
  /** A life lost. */
  | 'death'
  | 'points'
  /** A while kept up, or running out. */
  | 'time'
  /** The round won. */
  | 'round';

/** One figure of a rebus: a thing of the game, or a sign. */
export type Shown = { kind: KindId } | { sign: Sign };

/** One line of a machine's instructions: a rebus that says it without words, and the words. */
export type CardLine = Saying & { shows: readonly Shown[] };
