import type { Row } from '../../board';

/** Nothing, for a frame. */
export const SILENCE: Row = { semitone: 60, volumeStep: 0, timbre: 0 };

/** Rows of `frames` frames, each by how far along it is, from 0 to 1, and which it is. */
export const drawnOut = (
  frames: number,
  at: (share: number, nth: number) => Row,
): Row[] =>
  Array.from({ length: Math.max(1, Math.round(frames)) }, (_, nth) =>
    at(frames <= 1 ? 0 : nth / (frames - 1), nth),
  );

/** One pitch to another, dying away. */
export const slide = (
  from: number,
  to: number,
  frames: number,
  { volume = 14, timbre = 0.5, bend = 1 } = {},
): Row[] =>
  drawnOut(frames, (share) => ({
    semitone: from + (to - from) * share ** bend,
    volumeStep: volume * (1 - 0.85 * share),
    timbre,
  }));

/** A noise that falls: big from low down, small from high up. */
export const boom = (clock: number, frames: number, volume = 14): Row[] =>
  slide(clock, clock - 26, frames, { volume, timbre: 0 });

/** Pitches one after another, `each` frames long, every one struck anew. */
export const inTurn = (
  pitches: readonly number[],
  each: number,
  { volume = 14, timbre = 0.5, dies = 0.5, fades = 0 } = {},
): Row[] =>
  pitches.flatMap((semitone, n) =>
    drawnOut(each, (share) => ({
      semitone,
      volumeStep:
        volume * (1 - dies * share) * (1 - (fades * n) / pitches.length),
      timbre,
    })),
  );

/** `rows` going up and down by `depth` semitones, `depth` growing from the first of them. */
export const shaking = (
  rows: readonly Row[],
  depth: number,
  every: number,
): Row[] =>
  rows.map((row, n) => ({
    ...row,
    semitone:
      row.semitone +
      depth * (n / rows.length) * Math.sin((2 * Math.PI * n) / every),
  }));

/** How a machine moves from one note to another, and how long it takes over it. */
export type Manner = {
  /** Slides there, trembles between the note and its octave, or simply goes. */
  goes: 'plainly' | 'gliding' | 'trembling';
  /** How many times as long as others it takes. */
  slow: number;
};

/** `rows` in a machine's own manner. */
export function mannered(rows: readonly Row[], { goes, slow }: Manner): Row[] {
  let last = rows[0]?.semitone ?? 0;
  return Array.from({ length: Math.ceil(rows.length * slow) }, (_, n): Row => {
    const row = rows[Math.floor(n / slow)] ?? SILENCE;
    last += (row.semitone - last) * (goes === 'gliding' ? 0.45 : 1);
    return {
      ...row,
      semitone: last + (goes === 'trembling' && n % 4 > 1 ? 12 : 0),
    };
  });
}

/** `rows` and what is left of them, twice as soft. */
export const echoed = (rows: readonly Row[], gap: number): Row[] => [
  ...rows,
  ...Array.from({ length: gap }, () => SILENCE),
  ...rows.map((row) => ({ ...row, volumeStep: row.volumeStep * 0.45 })),
];
