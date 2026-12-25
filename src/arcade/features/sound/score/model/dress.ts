import type { Rolls } from '@/arcade/shared/rolls';

import type { Dress } from '../config/kinds';
import { chordOver, isTone, nearest, pitchAt, roundTo } from '../lib/scale';
import type { Line } from './motif';
import { type Bars, foldedInto, type Note, sung } from './note';
import { startsOf, stepsOf, stressOf } from './rhythm';

/** Where chords are set: under a tune and over its bass. */
const MIDDLE = 55;

const eachBar = (
  { chords, metre }: Bars,
  of: (root: number, from: number, bar: number) => Note[],
): Note[] => chords.flatMap((root, bar) => of(root, bar * stepsOf(metre), bar));

/** The chord's tones one after another, in an order by dice that is the same in every bar. */
function rolled(bars: Bars, rolls: Rolls, loudShare: number): Note[] {
  const { scale, metre } = bars;
  const every = rolls.among('every', [1, 2, 2]);
  const order = rolls.shuffled('order', [0, 1, 2, 3]);
  const stepsLong = rolls.among('cycle', [4, 4, 3, 6]);
  return eachBar(bars, (root, from) => {
    const low = foldedInto(pitchAt(scale, root), MIDDLE);
    const tones = [0, ...chordOver(scale, root), 12];
    return Array.from({ length: stepsOf(metre) / every }, (_, n) => {
      const nth = order[(n % stepsLong) % order.length] ?? 0;
      const span = { onset: from + n * every, stepsLong: every };
      return sung('chord', span, low + (tones[nth] ?? 0), { loudShare });
    });
  });
}

/** One long tone a bar, going as little up or down as the chords let it. */
function countered(bars: Bars, loudShare: number): Note[] {
  const { scale, metre } = bars;
  let last = -4;
  return eachBar(bars, (root, from) => {
    last = nearest(last, (degree) => isTone(degree, root));
    return [
      sung(
        'chord',
        { onset: from, stepsLong: stepsOf(metre) - 1 },
        pitchAt(scale, last),
        {
          loudShare,
        },
      ),
    ];
  });
}

/** Whether two pitches so many semitones apart grate on each other. */
const rubs = (apart: number): boolean => [1, 11].includes(roundTo(apart, 12));

/** What goes with `line` over `bars`: a part of its own, for the channel under the tune's. */
export function dressed(
  dress: Dress,
  line: Line,
  bars: Bars,
  rolls: Rolls,
): Note[] {
  const { scale, metre, chords } = bars;
  const steps = stepsOf(metre);
  switch (dress) {
    case 'none': {
      return [];
    }
    case 'spin': {
      return eachBar(bars, (root, at) => [
        sung(
          'chord',
          { onset: at, stepsLong: steps },
          foldedInto(pitchAt(scale, root), MIDDLE),
          { also: chordOver(scale, root), loudShare: 0.6 },
        ),
      ]);
    }
    case 'stabs': {
      return eachBar(bars, (root, from) =>
        startsOf(metre).map((start, n) => {
          const at = from + start + (metre.beats[n] ?? 4) / 2;
          return sung(
            'chord',
            { onset: at, stepsLong: 1 },
            foldedInto(pitchAt(scale, root), MIDDLE),
            { also: chordOver(scale, root), loudShare: 0.75 },
          );
        }),
      );
    }
    case 'roll': {
      return rolled(bars, rolls, 0.6);
    }
    case 'echo': {
      const late = rolls.among('late', [2, 3, 3, 4]);
      const all = steps * chords.length;
      return line.flatMap(({ onset: from, stepsLong, scaleDegree }) => {
        const at = (from + late) % all;
        const pitch = pitchAt(scale, scaleDegree);
        const isRubbed = line.some(
          (tone) =>
            tone.onset < at + stepsLong &&
            tone.onset + tone.stepsLong > at &&
            rubs(pitchAt(scale, tone.scaleDegree) - pitch),
        );
        return isRubbed
          ? []
          : [
              sung('chord', { onset: at, stepsLong }, pitch, {
                loudShare: 0.45,
              }),
            ];
      });
    }
    case 'shadow': {
      return line.flatMap(({ onset: at, stepsLong, scaleDegree }) => {
        if (stressOf(metre, at) < 2 && stepsLong < 3) return [];
        const root = chords[Math.floor(at / steps)] ?? 0;
        const under = nearest(
          scaleDegree - 3,
          (tone) =>
            tone <= scaleDegree - 2 &&
            isTone(tone, root) &&
            !scale.mode.skips.includes(roundTo(tone, 7)),
        );
        return [
          sung('chord', { onset: at, stepsLong }, pitchAt(scale, under), {
            loudShare: 0.7,
          }),
        ];
      });
    }
    case 'counter': {
      return countered(bars, 0.65);
    }
    default: {
      throw new TypeError(`Not a dress: ${String(dress satisfies never)}`);
    }
  }
}
