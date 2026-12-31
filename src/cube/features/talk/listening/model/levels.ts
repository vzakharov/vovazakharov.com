import type { Curve } from '@/sound/shared/speech';

import {
  HEARD_AT,
  loudness,
  nearestIn,
  spaced,
  spectraWhole,
} from '../../spectrum';
import { ringing } from './bands';
import { type Mouth, mouths, RINGING_WIDTHS, steadily } from './mouths';
import { SAID_AT, STILL_MOUTH, toneOf } from './tone';

/** Samples about a frame its loudness is read off. */
export const BRIEF_LOOK = 0.016 * HEARD_AT;

/** The hisses heard once to tell how loud any is. */
const CENTRES = spaced(1000, 8000, 7);
const SPREADS = spaced(500, 5000, 5);

/**
 * The hertz a loudness is read between: a voice's low part, its high part, a
 * hiss. A speaker's is told as a share of the cube's mouth's, so both are read
 * by these.
 */
export const READ_BETWEEN = {
  low: [60, 3500],
  high: [3500, 8000],
  hiss: [1000, 8000],
} as const;

/** Hertz the low part of a voice is read at, and one for all of its high part. */
const LOW = Array.from({ length: 24 }, (_, i) => 100 + i * 145);
const HIGH = 4500;

/** How loud each shape of the mouth is with the voice at 1, in its low part and its high one. */
export type Sung = { lower: number; upper: number };

/** How loud what the cube's mouth makes is, by the ear that hears speech. */
export type Levels = {
  /** By each shape of `mouths()`. */
  sung: readonly Sung[];
  /** How loud a hiss at 1 is about `centre`, `spread` wide. */
  hissed: (centre: number, spread: number) => number;
};

/** Hears the mouth held as `held` says, and tells how loud it is between two pitches. */
function hearing(held: Partial<Record<Curve, number>>) {
  const spectra = spectraWhole(toneOf(60, held), BRIEF_LOOK);
  return (low: number, high: number): number =>
    steadily(
      spectra.map((spectrum) => loudness(spectrum, BRIEF_LOOK, low, high)),
    );
}

const octavesOff = (a: number, b: number): number => Math.abs(Math.log2(a / b));

function heard(): Levels {
  const plain = hearing({ voicing: 1 });
  const flatly = {
    lower: plain(...READ_BETWEEN.low),
    upper: plain(...READ_BETWEEN.high),
  };
  // A shape against the plain one, by its resonances alone.
  const [first, second, third] = RINGING_WIDTHS;
  const rung = new Map<string, Float64Array>();
  /** A resonance at each of `LOW`, then at `HIGH`. */
  const ring = (hertz: number, width: number): Float64Array => {
    const key = `${String(hertz)} ${String(width)}`;
    const powers =
      rung.get(key) ??
      Float64Array.from([...LOW, HIGH], (at) =>
        ringing(SAID_AT, hertz, width, at),
      );
    rung.set(key, powers);
    return powers;
  };
  const through = ({ f1, f2, f3, damp }: Mouth): Sung => {
    const [one, two, three] = [
      ring(f1, first),
      ring(f2, second * damp),
      ring(f3, third * damp),
    ];
    const at = (i: number) => (one[i] ?? 0) * (two[i] ?? 0) * (three[i] ?? 0);
    let lower = 0;
    for (const [i, hertz] of LOW.entries()) lower += (100 / hertz) ** 2 * at(i);
    return { lower, upper: at(LOW.length) };
  };
  const known = through(STILL_MOUTH);
  const hisses = CENTRES.map((hissCentre) =>
    SPREADS.map((hissWidth) =>
      hearing({ hiss: 1, hissCentre, hissWidth })(...READ_BETWEEN.hiss),
    ),
  );
  return {
    sung: mouths().known.map(({ mouth }) => {
      const { lower, upper } = through(mouth);
      return {
        lower: flatly.lower * Math.sqrt(lower / known.lower),
        upper: flatly.upper * Math.sqrt(upper / known.upper),
      };
    }),
    hissed: (centre, spread) =>
      hisses[nearestIn(CENTRES, centre, octavesOff)]?.[
        nearestIn(SPREADS, spread, octavesOff)
      ] ?? 1,
  };
}

let known: Levels | null = null;

/** How loud the cube's mouth is, heard the first time it is asked for: a part of a second. */
export const levels = (): Levels => (known ??= heard());
