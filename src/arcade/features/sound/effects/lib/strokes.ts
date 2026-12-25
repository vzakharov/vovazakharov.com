import type { Row } from '../../chip';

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
  { volume = 14, colour = 0.5, bend = 1 } = {},
): Row[] =>
  drawnOut(frames, (share) => ({
    pitch: from + (to - from) * share ** bend,
    volume: volume * (1 - 0.85 * share),
    colour,
  }));

/** Pitches one after another, `each` frames long, every one struck anew. */
export const steps = (
  pitches: readonly number[],
  each: number,
  { volume = 14, colour = 0.5, dies = 0.5, fades = 0 } = {},
): Row[] =>
  pitches.flatMap((pitch, n) =>
    drawnOut(each, (share) => ({
      pitch,
      volume: volume * (1 - dies * share) * (1 - (fades * n) / pitches.length),
      colour,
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
    pitch:
      row.pitch +
      depth * (n / rows.length) * Math.sin((2 * Math.PI * n) / every),
  }));

/** `rows` and what is left of them, twice as soft. */
export const echoed = (rows: readonly Row[], gap: number): Row[] => [
  ...rows,
  ...Array.from({ length: gap }, () => ({ pitch: 0, volume: 0, colour: 0 })),
  ...rows.map((row) => ({ ...row, volume: row.volume * 0.45 })),
];
