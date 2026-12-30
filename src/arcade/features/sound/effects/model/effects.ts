import type { Named } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';
import type { Design, Happening, KindId } from '@/arcade/entities/game';
import type { Scale } from '@/arcade/entities/theme';

import type { Loud } from '../../band';
import type { Chip, Row, Track, Wave } from '../../board';
import { type Manner, mannered } from '../lib/strokes';
import { askOf, isCommonIn, marksOf } from './ask';
import { cryOf } from './cries';
import { meaningOf } from './meaning';

/** Which of two at once is heard, and which a channel is taken from. */
export type Weighty = { matters: number };

/**
 * What is sounded when something happens, as loud as it is among the machine's
 * effects. Two of one name sound the same.
 */
export type Effect = Named &
  Loud &
  Weighty & {
    tone?: Track;
    burst?: Track;
  };

/** How much what happened matters, whatever it happened to. */
const WEIGHTS: Record<Happening, number> = {
  die: 20,
  enter: 14,
  leave: 14,
  scare: 12,
  close: 9,
  tally: 8,
  fill: 7,
  turn: 6,
  end: 6,
  take: 5,
  stun: 5,
  flip: 5,
  warp: 5,
  fling: 4,
  bring: 3,
  drop: 3,
  jump: 3,
  deed: 2,
  bounce: 2,
  shove: 1,
  score: 1,
  dig: 0,
};

/** What happens so often that it is sounded softly. */
const SOFT: ReadonlySet<Happening> = new Set([
  'deed',
  'bounce',
  'dig',
  'shove',
  'score',
  'jump',
]);

/** Semitones a repeat is off its pitch by turns, too little to be heard as another note. */
const DETUNES = [0, 0.2, -0.15, 0.1, -0.25, 0.3] as const;

/** Degrees the scale is climbed by from a round's start to its aim. */
const CLIMB = 14;

/** `rows` for a board with no noise: a wave without order, thrown about. */
const jumbled = (rows: readonly Row[]): Row[] =>
  rows.map((row, n) => ({
    ...row,
    semitone: row.semitone - 48 + ((n * 7) % 5) * 3,
  }));

const trackOf = (wave: Wave, rows: readonly Row[], off: number): Track => ({
  wave,
  rows: rows.map((row) => ({ ...row, semitone: row.semitone + off })),
});

/** What the machine sounds as something happens to one of `kind`. */
export type Effects = (
  what: Happening,
  kind: KindId,
  state: { progress: number; nth: number },
) => Effect;

/** The effects of one machine, by dice. */
export function effectsOf(
  design: Design,
  chip: Chip,
  scale: Scale,
  rolls: Rolls,
): Effects {
  const marks = marksOf(design, chip, rolls.under('marks'));
  const manner: Manner = {
    goes: rolls.weighed('goes', [
      ['plainly', 4],
      ['gliding', 2],
      ['trembling', 2],
    ]),
    slow: 0.8 + 0.6 * rolls.share('slow'),
  };
  return (what, kind, { progress, nth: all }) => {
    const nth = all % DETUNES.length;
    const climbed = Math.round(CLIMB * Math.max(0, Math.min(1, progress)));
    const mark = marks[kind] ?? { scaleDegree: 0, timbre: 0.5, leaps: 2 };
    const meaning = meaningOf(design, what, kind);
    const isCommon = isCommonIn(design, kind);
    const { tone, burst } = cryOf(
      what,
      design.deed,
      askOf(mark, scale, {
        meaning,
        isCommon,
        climbed,
        repeats: nth,
        luck: rolls,
      }),
    );
    const off = DETUNES[nth] ?? 0;
    const { waves } = chip;
    return {
      name: [what, kind, climbed, nth].join('/'),
      matters:
        WEIGHTS[what] + (meaning === 'plain' ? 0 : 1) - (isCommon ? 2 : 0),
      loudShare: what === 'die' ? 1 : SOFT.has(what) || isCommon ? 0.5 : 0.8,
      ...(tone && {
        // What is short and soft stays so in any manner.
        tone: trackOf(
          waves.tone,
          SOFT.has(what) || isCommon ? tone : mannered(tone, manner),
          off,
        ),
      }),
      ...(burst && {
        burst: trackOf(
          waves.burst,
          waves.burst.shape === 'noise' ? burst : jumbled(burst),
          off,
        ),
      }),
    };
  };
}
