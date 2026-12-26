import type { Rolls } from '@/arcade/shared/rolls';

import type { Metre } from '../config/metres';
import { CONTOURS, type Turn } from '../config/plans';
import type { WithDegree } from '../lib/scale';
import { type Span, startsOf, stepsOf } from './rhythm';

/** A note of a tune, its pitch a degree of the scale. */
export type Tone = Span & WithDegree;
export type Line = readonly Tone[];

/** What a tune is made out of: a bar, and the bar that goes with it. */
export type Motif = { says: Line; answers: Line };
export type WithMotif = { motif: Motif };

const lifted = (line: Line, by: number): Tone[] =>
  line.map((tone) => ({ ...tone, scaleDegree: tone.scaleDegree + by }));

const firstOf = (line: Line): number => line[0]?.scaleDegree ?? 0;

const turned = (line: Line): Tone[] =>
  line.map((tone) => ({
    ...tone,
    scaleDegree: 2 * firstOf(line) - tone.scaleDegree,
  }));

const mirrored = (line: Line): Tone[] =>
  line.map((tone, n) => ({
    ...tone,
    scaleDegree: line.at(-1 - n)?.scaleDegree ?? tone.scaleDegree,
  }));

/** The beginning of `line` over and over, a degree further on in `way` each time. */
function pieces(line: Line, metre: Metre, way: number): Tone[] {
  const starts = startsOf(metre);
  const half = starts[Math.floor(starts.length / 2)] ?? 0;
  const steps = stepsOf(metre);
  const every = half * 2 === steps ? half : (metre.beats[0] ?? steps);
  const piece = line.filter(({ onset: at }) => at < every);
  return Array.from({ length: Math.ceil(steps / every) }, (_, n) =>
    lifted(piece, n * way).flatMap((tone) => {
      const at = tone.onset + n * every;
      const until = Math.min(steps, at + tone.stepsLong, (n + 1) * every);
      return at < steps ? [{ ...tone, onset: at, stepsLong: until - at }] : [];
    }),
  ).flat();
}

/** Half of `line`, the first or the second, as long as the whole. */
function slowed(line: Line, metre: Metre, second: boolean): Tone[] {
  const steps = stepsOf(metre);
  const from = second ? steps : 0;
  const slow = line.flatMap((tone) => {
    const at = tone.onset * 2 - from;
    return at < 0 || at >= steps
      ? []
      : [
          {
            ...tone,
            onset: at,
            stepsLong: Math.min(tone.stepsLong * 2, steps - at),
          },
        ];
  });
  const [head] = slow;
  if (head === undefined)
    return [{ onset: 0, stepsLong: steps, scaleDegree: firstOf(line) }];
  // What is held over from the first half goes on under the second.
  return head.onset === 0
    ? slow
    : [
        { ...head, onset: 0, stepsLong: head.onset + head.stepsLong },
        ...slow.slice(1),
      ];
}

/** `motif` as a bar of a tune turns it; the ones that rest are written, not turned. */
export function turnedBy(
  { says, answers }: Motif,
  turn: Exclude<Turn, 'open' | 'home'>,
  metre: Metre,
  second: boolean,
): Tone[] {
  switch (turn) {
    case 'same': {
      return [...says];
    }
    case 'answer': {
      return [...answers];
    }
    case 'turned': {
      return turned(says);
    }
    case 'mirrored': {
      return mirrored(says);
    }
    case 'pieces': {
      return pieces(says, metre, firstOf(says) > 2 ? -1 : 1);
    }
    case 'slowed': {
      return slowed(says, metre, second);
    }
    default: {
      throw new TypeError(`Not a turn: ${String(turn satisfies never)}`);
    }
  }
}

/** Where `points` lead at `share` of the way along them. */
function along(points: readonly number[], share: number): number {
  const at = share * (points.length - 1);
  const from = Math.floor(at);
  const start = points[from] ?? 0;
  return start + (at - from) * ((points[from + 1] ?? start) - start);
}

/**
 * `spans` with pitches along a contour by dice, now and then coming back to
 * one of them between, and seldom staying where they are.
 */
export function drawn(spans: readonly Span[], rolls: Rolls): Tone[] {
  const contour = rolls.among('contour', Object.values(CONTOURS));
  const wide = rolls.whole('wide', 2, 5);
  const returns = spans.length > 4 && rolls.happens('returns', 0.3);
  const line: Tone[] = [];
  for (const [n, span] of spans.entries()) {
    const share = spans.length < 2 ? 0 : n / (spans.length - 1);
    const led = Math.round(wide * along(contour, share));
    const degree = returns && n % 2 === 1 ? 0 : led;
    const stays = line.at(-1)?.scaleDegree === degree;
    const sways = stays && rolls.happens(`sways/${String(n)}`, 0.65);
    line.push({ ...span, scaleDegree: degree + (sways ? 1 : 0) });
  }
  return line;
}
