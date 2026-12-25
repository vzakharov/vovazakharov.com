import { memo } from '@/dice/shared/lib/memo';

import { type Rolls, rollsOf } from '../rolls';
import { ALPHABETS } from './config/alphabets';
import type { WithRuns } from './config/hand';
import { SCHOOLS } from './config/sounds';
import { SYLLABARIES } from './config/syllabaries';
import { saying } from './lib/saying';
import { speechOf } from './lib/speech';
import { writingOf } from './lib/writing';

export type Tongue = WithRuns & {
  /** Its letters by the character each is held as, in strokes on the picture's net. */
  letters: Readonly<Record<string, string>>;
  /** What it says for `english`: the same word for the same word each time; digits and `©` stay. */
  say: (english: string) => string;
  /** What it said, in Latin letters, for a page or a screen reader. */
  latin: (said: string) => string;
};

const HANDS = Object.values({ ...ALPHABETS, ...SYLLABARIES });

/** How many throws a tongue is given to come by letters enough. */
const TRIES = 60;

/** `values` dealt out so that no two of so many in a row are the same. */
function dealt<T>(name: string, values: readonly T[], nth: number): T {
  const order = rollsOf(String(Math.floor(nth / values.length))).under(
    'tongues',
  );
  const value = order.shuffled(name, values)[nth % values.length];
  if (value === undefined) throw new Error(`No tongue ${String(nth)}`);
  return value;
}

function tongueOfNumber(nth: number): Tongue {
  const hand = dealt('hands', HANDS, nth);
  const rolls = rollsOf(String(nth)).under('tongue');
  const speech = speechOf(hand.room, rolls.under('speech'));
  for (let n = 0; n < TRIES; n += 1) {
    const writing = writingOf(
      hand,
      speech,
      rolls.under(`writing/${String(n)}`),
    );
    if (writing === null) continue;
    const { letters } = writing;
    const { runs } = hand;
    return {
      letters,
      runs,
      ...saying(speech, writing, dealt('schools', SCHOOLS, nth), rolls),
    };
  }
  throw new Error(`Too few letters for tongue ${String(nth)}`);
}

const tongues = memo<Tongue>(32);

/** The tongue numbered `nth`, the same on every machine that speaks it. */
export const tongueAt = (nth: number): Tongue =>
  tongues(String(nth), () => tongueOfNumber(nth));

/** Which tongue a machine speaks, by its dice: a few are met everywhere, others once. */
export function tongueOf(rolls: Rolls): Tongue {
  return tongueAt(
    rolls.weighed(
      'tongue',
      HANDS.map((_, nth) => [nth, 1 / (nth + 1)] as const),
    ),
  );
}
