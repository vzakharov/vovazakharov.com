/** What a game is like to be in, each from 0 to 1, which its music is chosen by. */
export const TEMPERS = ['threat', 'haste', 'calm', 'puzzle'] as const;
export type Temper = Record<(typeof TEMPERS)[number], number>;

/** So much likelier than what has less. */
export type Likely = { odds: number };

/** That, and what each temper adds to it. */
export type Suited = Likely & { suits: Partial<Temper> };

export type Mode = Suited & {
  /** Its seven degrees, in semitones over the first. */
  semis: readonly [number, number, number, number, number, number, number];
  /** Degrees a tune leaves out, which makes it one of five notes. */
  skips: readonly number[];
  /** The degree whose chord leads home. */
  leads: number;
};

export const MODE_NAMES = [
  'major',
  'mixolydian',
  'lydian',
  'dorian',
  'minor',
  'harmonic',
  'phrygian',
  'spanish',
  'hungarian',
  'five of major',
  'five of minor',
  'hirajoshi',
  'insen',
] as const;
export type ModeName = (typeof MODE_NAMES)[number];

export const MODES: Record<ModeName, Mode> = {
  major: {
    semis: [0, 2, 4, 5, 7, 9, 11],
    skips: [],
    leads: 4,
    odds: 3,
    suits: { haste: 4, calm: 3, puzzle: 4 },
  },
  mixolydian: {
    semis: [0, 2, 4, 5, 7, 9, 10],
    skips: [],
    leads: 6,
    odds: 2,
    suits: { haste: 4, calm: 1 },
  },
  lydian: {
    semis: [0, 2, 4, 6, 7, 9, 11],
    skips: [],
    leads: 1,
    odds: 1,
    suits: { calm: 4, puzzle: 4 },
  },
  dorian: {
    semis: [0, 2, 3, 5, 7, 9, 10],
    skips: [],
    leads: 6,
    odds: 2,
    suits: { haste: 4, puzzle: 3, threat: 1 },
  },
  minor: {
    semis: [0, 2, 3, 5, 7, 8, 10],
    skips: [],
    leads: 6,
    odds: 2,
    suits: { threat: 3, haste: 3 },
  },
  harmonic: {
    semis: [0, 2, 3, 5, 7, 8, 11],
    skips: [],
    leads: 4,
    odds: 1,
    suits: { threat: 5, puzzle: 2 },
  },
  phrygian: {
    semis: [0, 1, 3, 5, 7, 8, 10],
    skips: [],
    leads: 1,
    odds: 0.5,
    suits: { threat: 5 },
  },
  spanish: {
    semis: [0, 1, 4, 5, 7, 8, 10],
    skips: [],
    leads: 1,
    odds: 0.5,
    suits: { threat: 4, haste: 1 },
  },
  hungarian: {
    semis: [0, 2, 3, 6, 7, 8, 11],
    skips: [],
    leads: 4,
    odds: 0.3,
    suits: { threat: 3, puzzle: 1 },
  },
  'five of major': {
    semis: [0, 2, 4, 5, 7, 9, 11],
    skips: [3, 6],
    leads: 4,
    odds: 1.5,
    suits: { calm: 4, haste: 2, puzzle: 1 },
  },
  'five of minor': {
    semis: [0, 2, 3, 5, 7, 8, 10],
    skips: [1, 5],
    leads: 6,
    odds: 1.5,
    suits: { haste: 3, threat: 2 },
  },
  hirajoshi: {
    semis: [0, 2, 3, 5, 7, 8, 10],
    skips: [3, 6],
    leads: 6,
    odds: 0.5,
    suits: { calm: 3, puzzle: 3 },
  },
  insen: {
    semis: [0, 1, 3, 5, 7, 8, 10],
    skips: [2, 5],
    leads: 1,
    odds: 0.3,
    suits: { calm: 2, threat: 1, puzzle: 2 },
  },
};
