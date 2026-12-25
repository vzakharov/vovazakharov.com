import type { Rolls } from '@/arcade/shared/rolls';

import { pitchAt } from '../lib/scale';
import type { Line, Motif } from './motif';
import { foldedInto, type Ground, type Note, type Passage, sung } from './note';
import { stepsOf } from './rhythm';

/** What a machine plays once: a coin, a round's start, a win, the end, and time running out. */
export const JINGLES = ['coin', 'start', 'won', 'lost', 'hurry'] as const;
export type Jingle = (typeof JINGLES)[number];

/** The longest a round's start may take, in seconds: the game is already on. */
const START = 2.1;

/** Two or three quick notes by dice, the last one highest and left to ring. */
const COINS = [
  [4, 7],
  [0, 7],
  [2, 4, 7],
  [7, 11],
  [0, 4, 7],
  [7, 6, 9],
] as const;

const steady = (
  steps: number,
  each: number,
  notes: readonly Note[],
): Passage => ({
  stepCount: steps,
  tempo: { easy: each, pressed: each },
  notes,
});

/** `motif`'s own jingles, for a machine whose step takes `each` seconds. */
export function jinglesOf(
  { says }: Motif,
  { scale, metre }: Ground,
  each: number,
  rolls: Rolls,
): Record<Jingle, Passage> {
  const steps = stepsOf(metre);
  const beat = metre.beats[0] ?? steps;
  const low = (degree: number) => foldedInto(pitchAt(scale, degree), 43);
  const lead = (at: number, stepsLong: number, degree: number): Note =>
    sung('lead', { onset: at, stepsLong }, pitchAt(scale, degree));
  const bass = (at: number, stepsLong: number, degree: number): Note =>
    sung('bass', { onset: at, stepsLong }, low(degree));
  const first = says[0]?.scaleDegree ?? 0;
  /** `line` from `at` on, its first note at `degree`. */
  const from = (line: Line, at: number, degree: number): Note[] =>
    line.map((tone) =>
      lead(at + tone.onset, tone.stepsLong, tone.scaleDegree - first + degree),
    );
  const piece = says.filter(({ onset: at }) => at < beat);
  const pieces = (degrees: readonly number[]): Note[] =>
    degrees.flatMap((degree, n) => [
      ...from(piece, n * beat, degree),
      bass(n * beat, beat, degree),
    ]);

  const coin = rolls.among('coin', COINS);
  const top = 3 * beat;
  const falls = Array.from({ length: 5 }, (_, n) => 7 - n);
  return {
    coin: steady(coin.length + 6, 0.06, [
      ...coin.map((degree, n) =>
        lead(n, n === coin.length - 1 ? 6 : 1, degree + 7),
      ),
    ]),
    start: steady(
      steps + beat * 2,
      Math.min(each, START / (steps + beat * 2)),
      [
        ...from(says, 0, 0),
        bass(0, beat, 0),
        bass(steps - beat, beat, scale.mode.leads),
        lead(steps, beat, 7),
        bass(steps, beat, 0),
      ],
    ),
    won: steady(top + 12, Math.min(each, 0.12), [
      ...pieces([0, 2, 4]),
      ...[7, 9, 11].map((degree, n) => lead(top + n, 1, degree)),
      lead(top + 3, 8, 14),
      sung('chord', { onset: top + 3, stepsLong: 8 }, pitchAt(scale, 7), {
        // Home is bright here, whatever the scale.
        also: [4, 7],
        loudShare: 0.8,
      }),
      bass(top + 3, 8, 0),
    ]),
    lost: steady(20, 0.13, [
      ...falls.map((degree, n) => lead(n * 2, 2, degree - 2 * (n % 2))),
      lead(10, 8, -5),
      bass(0, 6, 0),
      bass(6, 4, -1),
      sung('bass', { onset: 10, stepsLong: 9 }, low(0) - 5, {
        wail: { depth: 0.5, rounds: 6 },
      }),
    ]),
    hurry: steady(beat * 4, Math.min(each, 0.09), [
      ...from(piece, 0, 0),
      ...from(piece, beat, 0),
      ...from(piece, beat * 2, 1),
      ...from(piece, beat * 3, 1),
    ]),
  };
}
