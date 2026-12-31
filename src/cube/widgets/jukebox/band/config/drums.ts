/** A drum's skin: hertz it is hit at and comes down to, how loud, and seconds to a thousandth. */
type Tone = readonly [from: number, to: number, loud: number, seconds: number];

/** Air let through, hertz it is let through at, seconds it takes to come and to go. */
type Air = readonly [
  loud: number,
  pass: 'low' | 'band' | 'high',
  hz: number,
  q: number,
  comes: number,
  goes: number,
];

/** A plate or jingles: so many partials between two pitches, none in tune with another. */
type Metal = readonly [
  count: number,
  from: number,
  to: number,
  loud: number,
  seconds: number,
];

/** What a drummer strikes, by what is heard of it. */
export type Drum = {
  tones?: readonly Tone[];
  airs?: readonly Air[];
  metal?: Metal;
  /** Seconds after the first that it is hit again, as hands never clap at once. */
  again?: readonly number[];
};

/** What a drummer may strike. */
export const DRUMS = {
  kick: {
    tones: [
      [130, 47, 1, 0.42],
      [310, 90, 0.35, 0.05],
    ],
    airs: [[0.25, 'band', 2600, 0.8, 0, 0.012]],
  },
  // Two of them under two feet, each over before the next.
  'double kick': {
    tones: [
      [150, 54, 1, 0.15],
      [420, 110, 0.35, 0.03],
    ],
    airs: [[0.8, 'band', 3900, 0.8, 0, 0.009]],
  },
  snare: {
    tones: [
      [215, 182, 0.55, 0.16],
      [345, 325, 0.3, 0.1],
    ],
    airs: [
      [0.7, 'high', 1500, 0.7, 0, 0.17],
      [0.35, 'band', 900, 0.8, 0, 0.05],
    ],
  },
  brush: { airs: [[1, 'band', 3400, 0.5, 0.018, 0.17]] },
  rim: {
    tones: [
      [1720, 1690, 0.7, 0.045],
      [480, 470, 0.5, 0.06],
    ],
    airs: [[0.3, 'band', 2400, 1, 0, 0.01]],
  },
  clap: {
    airs: [[1, 'band', 1250, 1.1, 0, 0.09]],
    again: [0.011, 0.021, 0.034],
  },
  hat: {
    airs: [[0.5, 'high', 8200, 0.8, 0, 0.06]],
    metal: [9, 5200, 12_000, 0.5, 0.06],
  },
  'open-hat': {
    airs: [[0.5, 'high', 7600, 0.8, 0, 0.32]],
    metal: [11, 4600, 12_000, 0.5, 0.42],
  },
  ride: {
    airs: [[0.12, 'high', 6500, 0.7, 0, 0.5]],
    metal: [16, 2700, 9800, 0.7, 1.5],
    tones: [[3150, 3150, 0.25, 0.3]],
  },
  crash: {
    airs: [[0.7, 'high', 4200, 0.6, 0.004, 1.5]],
    metal: [18, 2100, 10_500, 0.6, 1.9],
  },
  shaker: { airs: [[1, 'band', 6400, 0.9, 0.022, 0.07]] },
  tambourine: {
    airs: [[0.25, 'high', 6000, 0.8, 0.004, 0.09]],
    metal: [14, 4300, 11_000, 0.8, 0.22],
  },
  triangle: { metal: [5, 2300, 9400, 1, 2.2] },
  cowbell: {
    tones: [
      [562, 560, 0.7, 0.2],
      [846, 843, 0.6, 0.16],
      [1690, 1685, 0.25, 0.1],
      [2540, 2530, 0.18, 0.08],
    ],
  },
  conga: {
    tones: [
      [226, 198, 1, 0.24],
      [410, 390, 0.25, 0.07],
    ],
    airs: [[0.2, 'band', 1900, 1, 0, 0.02]],
  },
  bongo: {
    tones: [
      [430, 388, 1, 0.13],
      [790, 760, 0.25, 0.05],
    ],
    airs: [[0.2, 'band', 2600, 1, 0, 0.012]],
  },
  surdo: {
    tones: [
      [84, 62, 1, 0.75],
      [150, 118, 0.3, 0.2],
    ],
    airs: [[0.1, 'band', 700, 1, 0, 0.02]],
  },
  tom: {
    tones: [
      [165, 104, 1, 0.42],
      [290, 220, 0.25, 0.12],
    ],
    airs: [[0.15, 'band', 1500, 1, 0, 0.02]],
  },
} as const satisfies Record<string, Drum>;
export type Piece = keyof typeof DRUMS;

export const PIECES = Object.keys(DRUMS).filter(
  (name): name is Piece => name in DRUMS,
);
