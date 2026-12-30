import type { Loud } from '@/sound/shared/signal';

import type { InstrumentName, Piece } from '../../band';
import type { Part } from '../../songs';

/** How loud somebody is on the desk, and where between the ears, from -1 to 1. */
export type Placed = Loud & { rightwards: number };

export const DESK: Record<Part, Placed> = {
  bass: { loudness: 0.62, rightwards: 0 },
  comp: { loudness: 0.3, rightwards: -0.38 },
  lead: { loudness: 0.52, rightwards: 0.1 },
  second: { loudness: 0.3, rightwards: 0.36 },
  answer: { loudness: 0.27, rightwards: 0.5 },
  pad: { loudness: 0.15, rightwards: 0 },
};

export const KIT: Record<Piece, Placed> = {
  kick: { loudness: 0.85, rightwards: 0 },
  'double kick': { loudness: 0.62, rightwards: 0 },
  snare: { loudness: 0.5, rightwards: 0.06 },
  brush: { loudness: 0.26, rightwards: -0.1 },
  rim: { loudness: 0.3, rightwards: -0.16 },
  clap: { loudness: 0.36, rightwards: 0.1 },
  hat: { loudness: 0.17, rightwards: 0.34 },
  'open-hat': { loudness: 0.17, rightwards: 0.34 },
  ride: { loudness: 0.15, rightwards: -0.36 },
  crash: { loudness: 0.24, rightwards: -0.28 },
  shaker: { loudness: 0.14, rightwards: -0.52 },
  tambourine: { loudness: 0.15, rightwards: 0.52 },
  triangle: { loudness: 0.09, rightwards: 0.6 },
  cowbell: { loudness: 0.15, rightwards: -0.24 },
  conga: { loudness: 0.36, rightwards: -0.42 },
  bongo: { loudness: 0.28, rightwards: 0.42 },
  surdo: { loudness: 0.72, rightwards: 0.04 },
  tom: { loudness: 0.5, rightwards: -0.22 },
};

/** Guitars whose every note is a chord already, and what each lets go of one on. */
export const RIFFS: Partial<Record<InstrumentName, InstrumentName>> = {
  'power chords': 'palm mutes',
};

/** Octaves an instrument is played over where a voice would sing, for those that are not at home there. */
export const SINGS_UP: Partial<Record<InstrumentName, number>> = {
  flute: 1,
  whistling: 1,
  ocarina: 1,
  celesta: 1,
  'toy piano': 1,
  'tuned cowbell': 1,
  kalimba: 1,
  'musical saw': 1,
  'steel pan': 0,
  cello: -1,
  bassoon: -1,
  trombone: -1,
};
