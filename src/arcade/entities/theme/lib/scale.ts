import type { Mode } from '../config/modes';

/**
 * What a machine's music and its effects are pitched in. A degree is a whole
 * number, 0 the tonic, seven to an octave, any octave up or down.
 */
export type Scale = { tonic: number; mode: Mode };

export type Scaled = { scale: Scale };
export type WithDegree = { scaleDegree: number };

export const roundTo = (value: number, by: number): number =>
  ((value % by) + by) % by;

/** The pitch of `degree`, in semitones. */
export const pitchAt = ({ tonic, mode }: Scale, degree: number): number =>
  tonic + (mode.semis[roundTo(degree, 7)] ?? 0) + 12 * Math.floor(degree / 7);

/** Semitones from `root`'s pitch to its chord's third and fifth. */
export const chordOver = (scale: Scale, root: number): [number, number] => [
  pitchAt(scale, root + 2) - pitchAt(scale, root),
  pitchAt(scale, root + 4) - pitchAt(scale, root),
];

/** Whether the chord on `root` can be rested on: its fifth is a true one. */
export const isSound = (scale: Scale, root: number): boolean =>
  chordOver(scale, root)[1] === 7;

export const isTone = (degree: number, root: number): boolean =>
  [0, 2, 4].includes(roundTo(degree - root, 7));

/** The degree nearest to `degree` that `holds`, the lower one of two. */
export function nearest(
  degree: number,
  holds: (degree: number) => boolean,
): number {
  for (let off = 0; off < 7; off += 1) {
    if (holds(degree - off)) return degree - off;
    if (holds(degree + off)) return degree + off;
  }
  return degree;
}

/** `pitch` by whole octaves into the one that `from` begins. */
export const foldedInto = (pitch: number, from: number): number =>
  from + ((((pitch - from) % 12) + 12) % 12);
