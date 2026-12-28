import type { PenKind } from '@/cube/shared/backend-protocol';

/** How much of a line's width a pass of it covers, how thickly it inks that, and how much of the paper's tooth it feels. */
type Pass = { covers: number; inks: number; bite: number };

/** A pass of a line, its middle `beside` the line's own by so much of its width. */
export type Thread = Pass & { beside: number };

/** How far it is from one place of a line to the next, in the sheet's units. */
export type Hopping = { hop: number };

/** What a kind of pen makes of a line, in the sheet's units. */
export type Nib = Hopping & {
  /** The line's width under a slow pen and under a fast one. */
  wide: { slow: number; fast: number };
  /** How much of its width goes by how much ink the pen brings round. */
  varies: number;
  /** How much of its width a line loses where a fast pen lifts. */
  tapers: number;
  /** How much darker a line is for the ink the pen brings round, and for going slow. */
  gains: { flow: number; slow: number };
  /** How much ink the paper's tooth keeps out, under a slow pen, and how much more under a fast one. */
  skips: { slow: number; more: number };
  /** How far across a rise of the paper is as the nib is dragged over it; null for a ball, which rolls over the tooth's own cells. */
  grain: number | null;
  /** How much of the paper shows through the ink at its thinnest. */
  shows: number;
  /** How much of its own light the ink keeps at its thickest. */
  keeps: number;
  /** Every pass, the darker of two showing where they meet. */
  threads: readonly Thread[];
};

/** `count` threads side by side over a line's whole width, each of them `at` its place from -1, one edge, to 1, the other. */
const abreast = (count: number, at: (place: number) => Pass): Thread[] =>
  Array.from({ length: count }, (_, i) => {
    const place = (2 * i) / (count - 1) - 1;
    const thread = at(place);
    return { ...thread, beside: (place * (1 - thread.covers)) / 2 };
  });

export const NIBS: Record<PenKind, Nib> = {
  // The ball's whole track, then the threads its ink gathers in, darker.
  // Drawings that hang for good are made of it, so none of its numbers moves.
  ballpoint: {
    wide: { slow: 5, fast: 3.3 },
    varies: 0.05,
    tapers: 0.5,
    gains: { flow: 0.07, slow: 0.3 },
    skips: { slow: 0.16, more: 0.5 },
    grain: null,
    hop: 2,
    shows: 0.42,
    keeps: 0.6,
    threads: [
      { covers: 1, beside: 0, inks: 0.55, bite: 0.4 },
      { covers: 0.46, beside: -0.25, inks: 0.88, bite: 1 },
      { covers: 0.4, beside: 0.28, inks: 1, bite: 0.8 },
    ],
  },
  // One even band, a little darker along its edges, where the ink stands: so
  // one line shows through another that crosses it.
  marker: {
    wide: { slow: 18, fast: 16.5 },
    varies: 0.01,
    tapers: 0,
    gains: { flow: 0, slow: 0 },
    skips: { slow: 0, more: 0 },
    grain: 1,
    hop: 2,
    shows: 0.5,
    keeps: 0.8,
    threads: [
      { covers: 0.8, beside: -0.1, inks: 0.5, bite: 0 },
      { covers: 0.8, beside: 0.1, inks: 0.5, bite: 0 },
      { covers: 0.1, beside: -0.45, inks: 0.68, bite: 0 },
      { covers: 0.1, beside: 0.45, inks: 0.68, bite: 0 },
    ],
  },
  pencil: {
    wide: { slow: 3.8, fast: 2.8 },
    varies: 0.05,
    tapers: 0.5,
    gains: { flow: 0.05, slow: 0.35 },
    skips: { slow: 0.95, more: 0.1 },
    grain: 1,
    hop: 0.8,
    shows: 0.72,
    keeps: 0.85,
    threads: abreast(4, (place) => ({
      covers: 0.32,
      inks: 1.12 - 0.15 * Math.abs(place),
      bite: 1 + 0.3 * Math.abs(place),
    })),
  },
  crayon: {
    wide: { slow: 16, fast: 13 },
    varies: 0.06,
    tapers: 0.1,
    gains: { flow: 0.05, slow: 0.1 },
    skips: { slow: 1.7, more: 0.5 },
    grain: 1.9,
    hop: 1.4,
    shows: 0.5,
    keeps: 0.9,
    threads: abreast(12, (place) => ({
      covers: 0.115,
      inks: 1.5 - 0.1 * Math.abs(place),
      bite: 1 + 0.4 * place ** 4,
    })),
  },
  // Grease laid on over the tooth, not into it: a smear with soft sides, and
  // on that the stick's own streaks, breaking off where it goes too fast to
  // leave enough of itself.
  lipstick: {
    wide: { slow: 26, fast: 21 },
    varies: 0.08,
    tapers: 0.3,
    gains: { flow: 0.07, slow: 0.2 },
    skips: { slow: 0.2, more: 0.75 },
    grain: 4,
    hop: 2,
    shows: 0.5,
    keeps: 0.74,
    threads: [
      { covers: 1, beside: 0, inks: 0.45, bite: 0.5 },
      { covers: 0.88, beside: 0.01, inks: 0.7, bite: 0.35 },
      { covers: 0.1, beside: -0.34, inks: 0.94, bite: 0.6 },
      { covers: 0.2, beside: -0.18, inks: 1, bite: 0.6 },
      { covers: 0.07, beside: -0.01, inks: 0.9, bite: 0.9 },
      { covers: 0.22, beside: 0.16, inks: 0.86, bite: 0.7 },
      { covers: 0.1, beside: 0.33, inks: 1.02, bite: 0.6 },
    ],
  },
};
