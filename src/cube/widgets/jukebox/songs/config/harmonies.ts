import type { ModeName } from '@/arcade/entities/theme';

/**
 * How many notes a chord is of, each a third over the last: three, four or
 * five; `open` is without its third, `sixth` and `hung` have one in its place.
 */
export const CHORD_COLOURS = {
  triad: [0, 2, 4],
  seventh: [0, 2, 4, 6],
  ninth: [0, 2, 6, 8],
  sixth: [0, 2, 4, 5],
  hung: [0, 3, 4],
  added: [0, 2, 4, 8],
  open: [0, 4],
} as const satisfies Record<string, readonly number[]>;
export type ChordColour = keyof typeof CHORD_COLOURS;

/** Where a song's chords go: a harmony of one kind of music, whatever else is of another. */
export type Harmony = {
  /** Chords a bar each, by their roots' degrees, said over again until eight bars are full; null for ones by dice. */
  tells: ReadonlyArray<readonly number[]> | null;
  /** The same for where a song goes when it leaves. */
  leaves: ReadonlyArray<readonly number[]> | null;
  colours: readonly ChordColour[];
  modes: readonly ModeName[];
  /** Whether the bass stays at home whatever is over it. */
  pedal?: boolean;
};

export const HARMONIES = {
  'four chords': {
    tells: [
      [0, 4, 5, 3],
      [0, 5, 3, 4],
      [5, 3, 0, 4],
      [0, 3, 5, 4],
      [0, 2, 3, 4],
      [0, 5, 1, 4],
    ],
    leaves: [
      [3, 4, 0, 5],
      [5, 4, 3, 4],
      [1, 4, 0, 0, 1, 4, 5, 4],
    ],
    colours: ['triad', 'added', 'hung'],
    modes: ['major', 'mixolydian', 'five of major', 'minor'],
  },
  'two chords': {
    tells: [
      [0, 0, 3, 3],
      [0, 0, 1, 1],
      [0, 0, 6, 6],
      [0, 3],
      [0, 6],
    ],
    leaves: [
      [5, 5, 3, 3],
      [2, 2, 3, 4],
      [3, 3, 6, 6],
    ],
    colours: ['seventh', 'ninth', 'sixth'],
    modes: ['dorian', 'mixolydian', 'lydian', 'minor'],
  },
  'round the circle': {
    tells: [
      [0, 3, 6, 2, 5, 1, 4, 0],
      [0, 5, 1, 4, 2, 5, 1, 4],
      [5, 1, 4, 0, 3, 6, 2, 5],
    ],
    leaves: [
      [2, 5, 1, 4, 2, 5, 1, 4],
      [3, 6, 2, 5, 1, 4, 0, 4],
    ],
    colours: ['seventh', 'ninth', 'sixth'],
    modes: ['major', 'harmonic', 'minor'],
  },
  'down the stairs': {
    tells: [
      [0, 6, 5, 4],
      [0, 4, 5, 2, 3, 0, 3, 4],
      [0, 6, 5, 4, 3, 2, 1, 4],
    ],
    leaves: [
      [5, 4, 3, 2],
      [3, 2, 1, 0, 3, 2, 4, 4],
    ],
    colours: ['triad', 'added', 'seventh'],
    modes: ['minor', 'harmonic', 'major', 'spanish', 'phrygian'],
  },
  blues: {
    tells: [
      [0, 3, 0, 0, 3, 4, 0, 4],
      [0, 0, 3, 3, 0, 4, 0, 4],
    ],
    leaves: [
      [3, 3, 0, 0, 3, 3, 4, 4],
      [3, 0, 3, 0, 1, 1, 4, 4],
    ],
    colours: ['seventh', 'sixth', 'ninth'],
    modes: ['mixolydian', 'dorian', 'five of minor'],
  },
  hymn: {
    tells: [
      [0, 3, 0, 4, 0, 3, 4, 0],
      [0, 4, 5, 2, 3, 0, 4, 0],
    ],
    leaves: [
      [3, 0, 3, 0, 5, 1, 4, 4],
      [5, 2, 3, 0, 1, 5, 4, 4],
    ],
    colours: ['triad', 'hung'],
    modes: ['major', 'lydian', 'dorian'],
  },
  climbing: {
    tells: [
      [0, 1, 2, 3],
      [0, 2, 3, 4],
      [5, 6, 0, 0],
      [0, 1, 3, 4],
    ],
    leaves: [
      [3, 4, 5, 5],
      [2, 3, 4, 4],
    ],
    colours: ['triad', 'added', 'ninth'],
    modes: ['major', 'minor', 'lydian', 'mixolydian'],
  },
  riff: {
    tells: [
      [0, 0, 5, 6],
      [0, 0, 1, 0],
      [0, 5, 2, 6],
      [0, 0, 3, 1],
      [0, 6, 0, 1],
    ],
    leaves: [
      [5, 5, 6, 6],
      [3, 3, 5, 6],
      [5, 6, 0, 0, 5, 6, 1, 1],
    ],
    colours: ['open'],
    modes: ['minor', 'phrygian', 'harmonic', 'spanish', 'hungarian'],
  },
  drone: {
    tells: [
      [0, 0, 6, 0],
      [0, 1, 0, 0],
      [0, 0, 0, 4],
      [0, 3, 6, 0],
    ],
    leaves: [
      [3, 3, 0, 0],
      [6, 6, 0, 0],
      [5, 4, 3, 0],
    ],
    colours: ['open', 'hung', 'triad'],
    modes: [
      'dorian',
      'phrygian',
      'spanish',
      'mixolydian',
      'hirajoshi',
      'insen',
      'hungarian',
    ],
    pedal: true,
  },
  tango: {
    tells: [
      [0, 0, 4, 4, 4, 4, 0, 0],
      [0, 3, 4, 0, 5, 3, 4, 0],
    ],
    leaves: [
      [3, 3, 0, 0, 5, 3, 4, 4],
      [2, 2, 5, 5, 3, 3, 4, 4],
    ],
    colours: ['triad', 'seventh'],
    modes: ['harmonic', 'hungarian', 'spanish'],
  },
  wandering: {
    tells: null,
    leaves: null,
    colours: ['triad', 'seventh', 'added', 'open'],
    modes: [
      'major',
      'dorian',
      'lydian',
      'minor',
      'harmonic',
      'five of major',
      'five of minor',
      'hirajoshi',
    ],
  },
} as const satisfies Record<string, Harmony>;
export type HarmonyName = keyof typeof HARMONIES;
