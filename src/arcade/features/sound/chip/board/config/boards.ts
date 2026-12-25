/** What a machine has to sound: the four parts of a tune, and the two of an effect. */
export const CHIP_PARTS = [
  'lead',
  'chord',
  'bass',
  'drums',
  /** An effect with a pitch. */
  'tone',
  /** An effect without one. */
  'burst',
] as const;
export type Part = (typeof CHIP_PARTS)[number];

/** A part of a tune with a pitch. */
export type Singing = Extract<Part, 'lead' | 'chord' | 'bass'>;

/** How a volume from 0 to 15 is heard. */
export type Law =
  | 'linear'
  /** Each step so many decibels. */
  | 'log'
  /** On or off: a pulse is made quieter by making it narrower. */
  | 'bit'
  /** No steps at all: a capacitor. */
  | 'smooth';

/** The shape a part's channel makes; `jumble` is a table of no order, for a board without noise. */
export type Shape =
  | 'pulse'
  | 'stair'
  | 'table'
  | 'noise'
  | 'bell'
  | 'soft'
  | 'jumble';

/** How loud a chip can be, and what goes where in it. */
export type Wiring = {
  law: Law;
  /** Which channel each part goes to. Parts on one channel take it from each other. */
  channels: Record<Part, number>;
};

export type Board = Wiring & {
  shapes: Record<Part, Shape>;
  /** How likely it has a speaking chip beside it. */
  talks: number;
};

/** The kinds of sound board there were. */
export const BOARDS = {
  /** Three square waves and a noise. */
  squares: {
    law: 'log',
    channels: { lead: 0, chord: 1, bass: 2, drums: 3, tone: 1, burst: 3 },
    shapes: {
      lead: 'pulse',
      chord: 'pulse',
      bass: 'pulse',
      drums: 'noise',
      tone: 'pulse',
      burst: 'noise',
    },
    talks: 0.35,
  },
  /** Two pulses, a stepped triangle and a noise. */
  console: {
    law: 'linear',
    channels: { lead: 0, chord: 1, bass: 2, drums: 3, tone: 1, burst: 3 },
    shapes: {
      lead: 'pulse',
      chord: 'pulse',
      bass: 'stair',
      drums: 'noise',
      tone: 'pulse',
      burst: 'noise',
    },
    talks: 0.2,
  },
  /** Three waves read from a table, and nothing to make a noise with. */
  tables: {
    law: 'linear',
    channels: { lead: 0, chord: 1, bass: 2, drums: 1, tone: 1, burst: 0 },
    shapes: {
      lead: 'table',
      chord: 'table',
      bass: 'table',
      drums: 'jumble',
      tone: 'table',
      burst: 'jumble',
    },
    talks: 0.2,
  },
  /** Sines shaking sines, and voices to spare. */
  bells: {
    law: 'log',
    channels: { lead: 0, chord: 1, bass: 2, drums: 3, tone: 4, burst: 3 },
    shapes: {
      lead: 'bell',
      chord: 'bell',
      bass: 'bell',
      drums: 'noise',
      tone: 'bell',
      burst: 'noise',
    },
    talks: 0.3,
  },
  /** Two channels, each a pulse or a noise. */
  pair: {
    law: 'linear',
    channels: { lead: 0, chord: 0, bass: 1, drums: 1, tone: 0, burst: 1 },
    shapes: {
      lead: 'pulse',
      chord: 'pulse',
      bass: 'pulse',
      drums: 'noise',
      tone: 'pulse',
      burst: 'noise',
    },
    talks: 0.1,
  },
  /** One wire to a loudspeaker, on or off. */
  beeper: {
    law: 'bit',
    channels: { lead: 0, chord: 0, bass: 0, drums: 0, tone: 0, burst: 0 },
    shapes: {
      lead: 'pulse',
      chord: 'pulse',
      bass: 'pulse',
      drums: 'noise',
      tone: 'pulse',
      burst: 'noise',
    },
    talks: 0,
  },
  /** No chip: a circuit soldered for each thing it has to sound. */
  circuits: {
    law: 'smooth',
    channels: { lead: 0, chord: 1, bass: 0, drums: 2, tone: 3, burst: 2 },
    shapes: {
      lead: 'soft',
      chord: 'soft',
      bass: 'soft',
      drums: 'noise',
      tone: 'pulse',
      burst: 'noise',
    },
    talks: 0.25,
  },
} as const satisfies Record<string, Board>;
export type BoardName = keyof typeof BOARDS;

/** How many of each stand in a room. */
export const BOARD_WEIGHTS: ReadonlyArray<readonly [BoardName, number]> = [
  ['squares', 20],
  ['console', 19],
  ['tables', 18],
  ['bells', 15],
  ['pair', 11],
  ['beeper', 8],
  ['circuits', 9],
];

/** How wide a pulse can be, as a share of its cycle. */
export const DUTIES = [0.125, 0.25, 0.5] as const;
