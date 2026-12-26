import type { Rolls } from '@/arcade/shared/rolls';

import { isTone, pitchAt, type Scale } from '../lib/scale';
import { chordsOf } from './harmony';
import {
  foldedInto,
  type Ground,
  type Note,
  type Pace,
  type Passage,
  struck,
  sung,
} from './note';
import { stepsOf } from './rhythm';

/** Degrees of a heart's few notes. */
const BEATS = [
  [0, -1, -2, -3],
  [0, -1],
  [0, -3],
  [0, 1],
  [0, -1, -2],
  [0, -2, -1, -3],
] as const;

/** Two to four low notes, over and over; from `stirredBy` on, for one that keeps silent until then. */
export function heartOf(scale: Scale, rolls: Rolls, stirredBy = 0): Passage[] {
  const beats = rolls.among('beats', BEATS);
  const low = foldedInto(scale.tonic, 43);
  const thumps = rolls.happens('thumps', 0.5);
  return [
    {
      stepCount: beats.length,
      tempo: {
        easy: 0.55 + 0.25 * rolls.share('easy'),
        pressed: 0.13 + 0.05 * rolls.share('pressed'),
      },
      notes: beats.flatMap((degree, at) => {
        const pitch = low + pitchAt(scale, degree) - scale.tonic;
        const span = { onset: at, stepsLong: 0.3 };
        return [
          sung('bass', span, pitch, { stirredBy }),
          // Its octave, for a loudspeaker with nothing to say to the first.
          sung('chord', span, pitch + 12, { stirredBy, loudShare: 0.8 }),
          ...(thumps ? [struck(at, 'kick', 0.8, stirredBy)] : []),
        ];
      }),
    },
  ];
}

/** One note that wails up and down and takes a breath, now and then from further up. */
export function sirenOf(scale: Scale, rolls: Rolls): Passage[] {
  const depth = rolls.whole('depth', 3, 7);
  const low = foldedInto(scale.tonic, 55);
  const every = 0.32 + 0.4 * rolls.share('every');
  const over = rolls.among('over', [1, 2, 4]);
  const breath = rolls.whole('breath', 1, 3);
  return [0, 0, over, 0].map((degree) => ({
    stepCount: 4 + breath,
    tempo: { easy: every, pressed: every * 0.45 },
    notes: [
      sung(
        'lead',
        { onset: 0, stepsLong: 4 },
        low + pitchAt(scale, degree) - scale.tonic,
        { loudShare: 0.5, wail: { depth, rounds: 4 } },
      ),
    ],
  }));
}

/** Lengths of two figures that take long to come together again. */
const LENGTHS = [
  [3, 5],
  [5, 7],
  [4, 7],
  [3, 7],
  [5, 6],
  [4, 5],
  [6, 7],
] as const;

/** Two figures of different length on the same chord, going round against each other. */
export function phasesOf(
  { scale, metre, pace }: Ground & { pace: Pace },
  rolls: Rolls,
): Passage[] {
  const steps = stepsOf(metre);
  const [over, under] = rolls.among('lengths', LENGTHS);
  const every = rolls.among('every', [1, 2, 2]);
  /** Which of a chord's tones a figure goes through, any three in a row different. */
  const figure = (name: string, length: number): number[] => {
    const tones: number[] = [];
    while (tones.length < length) {
      const last = new Set(tones.slice(-2));
      const others = [0, 1, 2, 3].filter((tone) => !last.has(tone));
      tones.push(rolls.among(`${name}/${String(tones.length)}`, others));
    }
    return tones;
  };
  const high = figure('high', over);
  const low = figure('low', under);
  const passage = (name: string, rest: 'home' | 'open'): Passage => {
    const roots = chordsOf(scale, 4, { opensOn: 0, rest }, rolls.under(name));
    const notes = roots.flatMap((root, nth): Note[] => {
      const from = nth * 2 * steps;
      const tones = Array.from(
        { length: 24 },
        (_, degree) => degree - 7,
      ).filter((degree) => isTone(degree, root));
      const count = (2 * steps) / every;
      const voice = (
        part: 'lead' | 'chord',
        of: readonly number[],
        up: number,
      ) =>
        Array.from({ length: count }, (_, n) => {
          const at = from + n * every;
          const step = of[(at / every) % of.length] ?? 0;
          return sung(
            part,
            { onset: at, stepsLong: every },
            pitchAt(scale, tones[up + step] ?? 0),
            { loudShare: part === 'lead' ? 0.85 : 0.6 },
          );
        });
      return [
        ...voice('lead', high, 3),
        ...voice('chord', low, 0),
        ...[from, from + steps].map((at) =>
          sung(
            'bass',
            { onset: at, stepsLong: steps },
            foldedInto(pitchAt(scale, root), 40),
            { stirredBy: 0.1 },
          ),
        ),
      ];
    });
    return { stepCount: 8 * steps, tempo: pace, notes };
  };
  return [passage('one', 'open'), passage('two', 'home')];
}

/** Steps of what a scared place sounds like, in semitones: nothing of any key. */
const SCARES = {
  chirp: [0, 3, 6, 9, 1, 4, 7, 10],
  wobble: [0, 0, 6, 6, 0, 0, 6, 6],
  run: [0, 2, 4, 6, 8, 6, 4, 2],
  climb: [0, 4, 1, 5, 2, 6, 3, 7],
} as const;

/** What is played while what hunts is scared. */
export function scareOf(scale: Scale, rolls: Rolls): Passage {
  const steps = rolls.among('scare', Object.values(SCARES));
  const each = 0.065 + 0.025 * rolls.share('each');
  const high = foldedInto(scale.tonic, 66);
  return {
    stepCount: steps.length,
    tempo: { easy: each, pressed: each },
    notes: [
      ...steps.map((off, at) =>
        sung('lead', { onset: at, stepsLong: 1 }, high + off, {
          loudShare: 0.7,
        }),
      ),
      ...[0, 4].map((at) =>
        sung(
          'bass',
          { onset: at, stepsLong: 2 },
          foldedInto(scale.tonic + 1.5 * at, 43),
        ),
      ),
    ],
  };
}
