import type { Rolls } from '@/arcade/shared/rolls';

import { CUTS, type Metre } from '../config/metres';

/** When something sounds, in steps from the start of what it is in, and for how many. */
export type Span = { onset: number; stepsLong: number };

export const stepsOf = ({ beats }: Metre): number =>
  beats.reduce((sum, beat) => sum + beat, 0);

/** Where each beat of a bar begins. */
export const startsOf = ({ beats }: Metre): number[] =>
  beats.map((_, n) => beats.slice(0, n).reduce((sum, beat) => sum + beat, 0));

/** How stressed a step of the bar is: 3 its first, 2 a beat's, 1 an eighth between, 0 what is finer. */
export function stressOf(metre: Metre, at: number): number {
  const step = at % stepsOf(metre);
  if (step === 0) return 3;
  const starts = startsOf(metre);
  if (starts.includes(step)) return 2;
  const start = starts.findLast((from) => from < step) ?? 0;
  return (step - start) % 2 === 0 ? 1 : 0;
}

/** Spans end to end, as long as `lengths`. */
export const endToEnd = (lengths: readonly number[], from = 0): Span[] =>
  lengths.map((stepsLong, n) => ({
    onset: from + lengths.slice(0, n).reduce((sum, length) => sum + length, 0),
    stepsLong,
  }));

/** The cuts a machine's rhythms are made of: few, so that one comes back. */
export type Palette = (beat: number, name: string) => readonly number[];

export function paletteOf(rolls: Rolls, busy: number): Palette {
  const drawn = (beat: 4 | 6) => {
    const weighed = CUTS[beat].map(
      ([cut, its]) => [cut, 0.04 + Math.exp(-8 * (its - busy) ** 2)] as const,
    );
    return [0, 1, 2].map((n) =>
      rolls.weighed(`cut/${String(beat)}/${String(n)}`, weighed),
    );
  };
  const few = { 4: drawn(4), 6: drawn(6) };
  return (beat, name) => {
    const cuts = beat === 6 ? few[6] : few[4];
    return (
      cuts[
        rolls.weighed(name, [
          [0, 5],
          [1, 4],
          [2, 1],
        ])
      ] ?? [beat]
    );
  };
}

/**
 * One bar's rhythm: a cut for each beat, often the one before it again, and
 * now and then a note held over into the next beat.
 */
export function barOf(
  { beats }: Metre,
  palette: Palette,
  rolls: Rolls,
  leans: number,
): Span[] {
  const cuts: Array<readonly number[]> = [];
  for (const [n, beat] of beats.entries()) {
    const two = cuts.at(-2);
    const again =
      two !== undefined &&
      beats[n - 2] === beat &&
      rolls.happens(`again/${String(n)}`, 0.55);
    cuts.push(again ? two : palette(beat, `beat/${String(n)}`));
  }
  const lengths: number[] = [];
  for (const [n, cut] of cuts.entries()) {
    const [first = 0, ...rest] = cut;
    const last = lengths.at(-1);
    const isHeld =
      last !== undefined &&
      last + first <= 6 &&
      rolls.happens(`held/${String(n)}`, leans);
    if (isHeld) lengths.splice(-1, 1, last + first, ...rest);
    else lengths.push(...cut);
  }
  return endToEnd(lengths);
}
