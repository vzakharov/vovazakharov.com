import type { Rolls } from '@/arcade/shared/rolls';

import type { Metre } from '../config/metres';
import type { Bar } from '../config/plans';
import { isTone, nearest, roundTo, type Scale } from '../lib/scale';
import { type Line, type Motif, type Tone, turnedBy } from './motif';
import { inRow, stepsOf, stressOf } from './rhythm';

/** Where a bar of a tune is: over which chord, coming from which degree, about which one. */
type Place = { root: number; last: number; about: number };

/** What it costs to go from one degree to the next: a step is best, and to stay is dull. */
const leapOf = (from: number, to: number): number => {
  const far = Math.abs(to - from);
  if (far === 0) return 0.6;
  return far <= 2 ? 0 : (far - 2) * 0.9;
};

/**
 * `line` over its chord, moved to where it fits best: what is stressed or held
 * is a tone of the chord, and what is not goes by step on one side at least.
 */
function fitted(
  line: Line,
  { root, last, about }: Place,
  scale: Scale,
  metre: Metre,
): Tone[] {
  const isKept = (degree: number): boolean =>
    !scale.mode.skips.includes(roundTo(degree, 7));
  const rests = (degree: number): boolean =>
    isKept(degree) && isTone(degree, root);
  /** How many of the kept degrees lie between two. */
  const apart = (one: number, other: number): number => {
    const [low, high] = one < other ? [one, other] : [other, one];
    let count = 0;
    for (let degree = low; degree < high; degree += 1) {
      count += Number(isKept(degree));
    }
    return count;
  };
  let best: Tone[] = [];
  let least = Number.POSITIVE_INFINITY;
  for (let shift = -7; shift <= 7; shift += 1) {
    let cost = 0;
    const settled = line.map((tone) => {
      const wanted = tone.degree + shift;
      const isFirm = stressOf(metre, tone.at) >= 2 || tone.long >= 4;
      const degree = nearest(wanted, isFirm ? rests : isKept);
      cost += Math.abs(degree - wanted) * (isFirm ? 0.6 : 0.3);
      return { ...tone, degree };
    });
    const smooth = settled.map((tone, n) => {
      if (rests(tone.degree)) return tone;
      const before = settled[n - 1]?.degree ?? last;
      const after = settled[n + 1]?.degree ?? tone.degree + 9;
      const isPassing =
        apart(before, tone.degree) <= 1 || apart(after, tone.degree) <= 1;
      return isPassing
        ? tone
        : { ...tone, degree: nearest(tone.degree, rests) };
    });
    const mean =
      smooth.reduce((sum, { degree }) => sum + degree, 0) / smooth.length;
    cost += leapOf(last, smooth[0]?.degree ?? last);
    cost += 0.8 * Math.abs(mean - about);
    for (const [n, { degree }] of smooth.entries()) {
      cost += 2 * Math.max(0, Math.abs(degree - about) - 5);
      const before = n === 0 ? undefined : smooth[n - 1];
      // Where the line moves, so does what is made of it.
      const moves = line[n]?.degree !== line[n - 1]?.degree;
      if (moves && before?.degree === degree) cost += 0.9;
    }
    if (cost < least) [best, least] = [smooth, cost];
  }
  return best;
}

/** A bar that comes to rest on `to`, by step, in the rhythm `says` begins with, and breathes. */
function resting(says: Line, to: number, last: number, metre: Metre): Tone[] {
  const steps = stepsOf(metre);
  const beat = metre.beats[0] ?? steps;
  const runs = says.filter(({ at }) => at < beat).slice(0, 3);
  const lengths = runs.map(({ at }, n) => (runs[n + 1]?.at ?? beat) - at);
  // A breath: the last beat is left to whoever goes on.
  const held = steps - beat - (metre.beats.at(-1) ?? 0);
  const way = last >= to ? 1 : -1;
  return inRow([...lengths, Math.max(4, held)]).map((span, n, all) => ({
    ...span,
    degree: to + way * (all.length - 1 - n),
  }));
}

type MelodyOfParams = { scale: Scale; metre: Metre; chords: readonly number[] };

/** Eight bars of `motif`, by `plan`, over `chords`. */
export function melodyOf(
  motif: Motif,
  plan: readonly Bar[],
  { scale, metre, chords }: MelodyOfParams,
  from: number,
): Tone[] {
  const steps = stepsOf(metre);
  const line: Tone[] = [];
  let last = from;
  for (const [n, [turn, lift]] of plan.entries()) {
    const root = chords[n % chords.length] ?? 0;
    const about = from + lift;
    let bar: Tone[];
    if (turn === 'home' || turn === 'open') {
      const to =
        turn === 'home'
          ? nearest(last, (degree) => roundTo(degree, 7) === 0)
          : nearest(
              about,
              (degree) =>
                isTone(degree, root) &&
                !scale.mode.skips.includes(roundTo(degree, 7)),
            );
      bar = resting(motif.says, to, last, metre);
    } else {
      const second = turn === 'slowed' && plan[n - 1]?.[0] === 'slowed';
      const lined = turnedBy(motif, turn, metre, second);
      bar = fitted(lined, { root, last, about }, scale, metre);
    }
    last = bar.at(-1)?.degree ?? last;
    line.push(...bar.map((tone) => ({ ...tone, at: tone.at + n * steps })));
  }
  return line;
}

/** `line` with its long notes broken by a neighbour, here and there by dice. */
export function graced(line: Line, scale: Scale, rolls: Rolls): Tone[] {
  return line.flatMap((tone, n) => {
    const { at, long, degree } = tone;
    if (long < 4 || long > 6 || !rolls.happens(`grace/${String(n)}`, 0.5)) {
      return [tone];
    }
    const next = line[n + 1]?.degree ?? degree;
    const way = next < degree ? -1 : 1;
    const isKept = (to: number): boolean =>
      to !== degree && !scale.mode.skips.includes(roundTo(to, 7));
    const beside = nearest(degree + way, isKept);
    const before = long - 2;
    return [
      { at, long: before, degree },
      { at: at + before, long: 1, degree: beside },
      { at: at + before + 1, long: 1, degree },
    ];
  });
}
