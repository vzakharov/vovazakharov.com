import type { Aimed } from '@/kernel/shared/typings';

import type { Rolls } from '@/arcade/shared/rolls';

import type { Metre } from '../config/metres';
import type { Bar } from '../config/plans';
import {
  isTone,
  nearest,
  roundTo,
  type Scale,
  type WithDegree,
} from '../lib/scale';
import { type Line, type Motif, type Tone, turnedBy } from './motif';
import type { Bars } from './note';
import { endToEnd, stepsOf, stressOf } from './rhythm';

/** From the degree that was sung last. */
type Coming = { last: number };

/** Where a bar of a tune is: over which chord, about which degree. */
type Place = Coming & { chordRoot: number; nearTo: number };

/** A degree that a tone may be sung on, and the cheapest way of coming to it. */
type Way = WithDegree & { price: number; before: Way | null };

const cheapest = (ways: readonly Way[]): Way | undefined =>
  ways.toSorted((one, other) => one.price - other.price)[0];

/** How far a bar may be moved from where it lies nearest to its place. */
const SHIFTS = [0, 1, -1, 2, -2] as const;

/** How far a tone may be bent within its bar: a week of degrees, so that one of any chord is among them. */
const BENDS = [...SHIFTS, 3, -3] as const;

/** What it costs to go from one degree to the next: a step is best. */
const leapOf = (from: number, to: number): number =>
  Math.max(0, Math.abs(to - from) - 2) * 0.9;

/**
 * `line` over its chord, moved to where it fits best. What is stressed or held
 * is a tone of the chord, what is not goes by step, and the line rises, falls
 * and stays where the motif does: a motif is known by its outline.
 */
function fitted(
  line: Line,
  { chordRoot: root, last, nearTo: about }: Place,
  { mode }: Scale,
  metre: Metre,
): Tone[] {
  const week = [0, 1, 2, 3, 4, 5, 6];
  const kept = week.map((degree) => !mode.skips.includes(degree));
  const tones = week.map(
    (degree) => (kept[degree] ?? false) && isTone(degree, root),
  );
  const isKept = (degree: number): boolean => kept[roundTo(degree, 7)] ?? false;
  const rests = (degree: number): boolean => tones[roundTo(degree, 7)] ?? false;
  const firm = line.map(
    ({ onset: at, stepsLong }) => stressOf(metre, at) >= 2 || stepsLong >= 4,
  );
  /** Whether nothing of the mode lies between two degrees. */
  const isStep = (one: number, other: number): boolean => {
    const way = Math.sign(other - one);
    for (let degree = one + way; degree !== other + way; degree += way) {
      if (isKept(degree)) return degree === other;
    }
    return true;
  };

  const between = (from: number, to: number, wanted: number): number => {
    const goes = Math.sign(to - from);
    const strays = goes === Math.sign(wanted) ? 0 : goes === 0 ? 1.5 : 0.8;
    const isLoose = !isStep(from, to) && !(rests(from) && rests(to));
    return leapOf(from, to) + strays + (isLoose ? 0.8 : 0);
  };

  /** The cheapest of `ways` to go on to `degree`, where the motif moves by `moves`. */
  const goneOn = (
    ways: readonly Way[],
    scaleDegree: number,
    moves: number,
  ): Way => {
    let best: Way = {
      scaleDegree,
      price: Number.POSITIVE_INFINITY,
      before: null,
    };
    for (const before of ways) {
      const price =
        before.price + between(before.scaleDegree, scaleDegree, moves);
      if (price < best.price) best = { scaleDegree, price, before };
    }
    return best;
  };

  /** The cheapest way through the whole line, moved by `shift`. */
  const wayAt = (shift: number, price: number): Way[] => {
    let ways: Way[] = [{ scaleDegree: last, price, before: null }];
    for (const [n, { scaleDegree }] of line.entries()) {
      const wanted = scaleDegree + shift;
      const fits = firm[n] === true ? rests : isKept;
      const moves =
        wanted - (n === 0 ? last : (line[n - 1]?.scaleDegree ?? 0) + shift);
      const before = ways;
      ways = BENDS.map((bend) => wanted + bend)
        .filter((to) => fits(to))
        .map((to) => {
          const way = goneOn(before, to, moves);
          const bent = 0.4 * Math.abs(to - wanted);
          const out = 2 * Math.max(0, Math.abs(to - about) - 5);
          return { ...way, price: way.price + bent + out };
        });
    }
    return ways;
  };

  const mean =
    line.reduce((sum, { scaleDegree }) => sum + scaleDegree, 0) / line.length;
  const middle = Math.round(about - mean);
  const best = cheapest(
    SHIFTS.flatMap((off) => wayAt(middle + off, 0.8 * Math.abs(off))),
  );
  const degrees: number[] = [];
  for (let way = best; way?.before; way = way.before) {
    degrees.unshift(way.scaleDegree);
  }
  return line.map((tone, n) => ({
    ...tone,
    scaleDegree: degrees[n] ?? tone.scaleDegree,
  }));
}

type RestingParams = Coming & Aimed;

/** A bar that comes to rest on `to`, by step, in the rhythm `says` begins with, and breathes. */
function resting(
  says: Line,
  { to, last }: RestingParams,
  { mode }: Scale,
  metre: Metre,
): Tone[] {
  const steps = stepsOf(metre);
  const beat = metre.beats[0] ?? steps;
  const runs = says.filter(({ onset: at }) => at < beat).slice(0, 3);
  const lengths = runs.map(
    ({ onset: at }, n) => (runs[n + 1]?.onset ?? beat) - at,
  );
  // A breath: the last beat is left to whoever goes on.
  const held = steps - beat - (metre.beats.at(-1) ?? 0);
  const way = last >= to ? 1 : -1;
  const spans = endToEnd([...lengths, Math.max(4, held)]);
  const down = [to];
  for (let at = to + way; down.length < spans.length; at += way) {
    if (!mode.skips.includes(roundTo(at, 7))) down.unshift(at);
  }
  return spans.map((span, n) => ({ ...span, scaleDegree: down[n] ?? to }));
}

/** Eight bars of `motif`, by `plan`, over the chords there are. */
export function melodyOf(
  motif: Motif,
  plan: readonly Bar[],
  { scale, metre, chords }: Bars,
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
      bar = resting(motif.says, { to, last }, scale, metre);
    } else {
      const second = turn === 'slowed' && plan[n - 1]?.[0] === 'slowed';
      const lined = turnedBy(motif, turn, metre, second);
      bar = fitted(
        lined,
        { chordRoot: root, last, nearTo: about },
        scale,
        metre,
      );
    }
    last = bar.at(-1)?.scaleDegree ?? last;
    line.push(
      ...bar.map((tone) => ({ ...tone, onset: tone.onset + n * steps })),
    );
  }
  return line;
}

/** `line` with its long notes broken by a neighbour, here and there by dice. */
export function graced(line: Line, scale: Scale, rolls: Rolls): Tone[] {
  return line.flatMap((tone, n) => {
    const { onset: at, stepsLong, scaleDegree } = tone;
    if (
      stepsLong < 4 ||
      stepsLong > 6 ||
      !rolls.happens(`grace/${String(n)}`, 0.5)
    ) {
      return [tone];
    }
    const next = line[n + 1]?.scaleDegree ?? scaleDegree;
    const way = next < scaleDegree ? -1 : 1;
    const isKept = (to: number): boolean =>
      to !== scaleDegree && !scale.mode.skips.includes(roundTo(to, 7));
    const beside = nearest(scaleDegree + way, isKept);
    const before = stepsLong - 2;
    return [
      { onset: at, stepsLong: before, scaleDegree },
      { onset: at + before, stepsLong: 1, scaleDegree: beside },
      { onset: at + before + 1, stepsLong: 1, scaleDegree },
    ];
  });
}
