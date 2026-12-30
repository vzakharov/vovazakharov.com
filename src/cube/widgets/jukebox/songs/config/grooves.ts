import type { Ranged } from '@/kernel/shared/typings';

import type { METRES } from '@/arcade/entities/theme';

import type { Piece } from '../../band';
import type { FamilyName } from './bands';

/**
 * When something is struck in a bar or a few, a letter to a step: `X` hard, `x`
 * as a rule, `-` softly, `2` and `3` so many times over in the one step, and
 * not at all where a dot is.
 */
type Strokes = string;

/** A drummer's hands and feet, by what is struck. */
export type Drumming = Partial<Record<Piece, Strokes>>;

/** What is danced to: how a bar goes, whatever is played over it. */
export type Groove = {
  metre: keyof typeof METRES;
  /** Seconds the first beat of a bar takes. */
  beat: Ranged;
  /** Which notes lean, and how far into their pair the second of two comes: a half is straight. */
  swing: Ranged & { of: 'eighths' | 'sixteenths' };
  drums: Drumming;
  /** What comes in once a song has got going. */
  more: Drumming;
  /** What the last bar of a phrase breaks into instead, from its middle on. */
  fill: Drumming;
  /**
   * Bass lines by the step: the chord's root, its third, its fifth, the octave,
   * and `A`, a step short of the next chord; a dot holds, a dash is silent.
   */
  basses: readonly string[];
  /**
   * When a chord is struck: `x` lets go of it at once, `X` holds it to the next,
   * a dash is silent. A guitar that plays riffs holds a bass line's letters too.
   */
  comps: readonly string[];
  /** Whose groove it is: strangers may sing over it, and never play the bass or the chords. */
  home?: FamilyName;
  /** How busy a tune over it is, from 0 to 1. */
  busy: Ranged;
  /** How hard all of it together is driven, for what is to sound worn out. */
  wornOut?: number;
};

const STRAIGHT = { of: 'eighths', from: 0.5, to: 0.5 } as const;
const LOOSE = { of: 'sixteenths', from: 0.52, to: 0.58 } as const;
const SWUNG = { of: 'eighths', from: 0.6, to: 0.67 } as const;

export const GROOVES = {
  disco: {
    metre: 'common',
    beat: { from: 0.46, to: 0.53 },
    swing: STRAIGHT,
    drums: { kick: 'X...X...X...X...', hat: 'x.-.x.-.x.-.x.-.' },
    more: {
      clap: '....X.......X...',
      'open-hat': '..x...x...x...x.',
      tambourine: '-.x--.x--.x--.x-',
    },
    fill: { snare: '........x.x.xxxX' },
    basses: ['R.O.R.O.R.O.A.O.', 'R-..R.O.--5.R.O.', 'R.-RO.-R5.-RO.A.'],
    comps: ['..x...x...x...x.', '..x..x..x..x..x.', '--X.....--x..x..'],
    busy: { from: 0.3, to: 0.6 },
  },
  soul: {
    metre: 'common',
    beat: { from: 0.5, to: 0.62 },
    swing: LOOSE,
    drums: {
      kick: 'X.....x.x.......',
      snare: '....X..-....X...',
      hat: 'x.-.x.-.x.-.x.-.',
    },
    more: { tambourine: '....x.......x...', rim: '..........-.....' },
    fill: { snare: '......x.x..xX.xx', tom: '........x...x...' },
    basses: ['R.....5.R.....A.', 'R...--R.3...5.A.', 'R..R....5.3.R.A.'],
    comps: ['X.....x---X.....', '--x---x---x---x-', 'X.......X.....x.'],
    busy: { from: 0.3, to: 0.6 },
  },
  funk: {
    metre: 'common',
    beat: { from: 0.54, to: 0.64 },
    swing: LOOSE,
    drums: {
      kick: 'X..x......x..x..',
      snare: '....X..-.-..X..-',
      hat: 'x-x-x-x-x-x-x-x-',
    },
    more: { 'open-hat': '..............x.', clap: '....x.......x...' },
    fill: { snare: '....X.-xX.-xx-xX' },
    basses: ['R-.R--O.-R5--.A.', 'R--R--3-5--5O-A.', '--R.R-O--.5.R-A-'],
    comps: ['..x..x....x..x..', 'x--x--x---x--x--', '....x..x....x.xx'],
    busy: { from: 0.5, to: 0.8 },
  },
  jazz: {
    metre: 'common',
    beat: { from: 0.42, to: 0.56 },
    swing: SWUNG,
    drums: {
      ride: 'x...x.-.x...x.-.',
      hat: '....x.......x...',
      kick: '-...-...-...-...',
    },
    more: { brush: '..............-.', rim: '............-...' },
    fill: { snare: '......-...x.x.X.' },
    basses: ['R...3...5...A...', 'R...5...3...A...', 'R...R...5...A...'],
    comps: ['x.....x---------', '------x.....x---', 'x-----X.........'],
    busy: { from: 0.4, to: 0.75 },
  },
  bossa: {
    metre: 'common',
    beat: { from: 0.56, to: 0.66 },
    swing: STRAIGHT,
    drums: {
      kick: 'x.....-.x.....-.',
      rim: 'x..x..x...x..x..',
      shaker: 'x-x-x-x-x-x-x-x-',
    },
    more: { triangle: '..x.....x...x...', conga: '......xx......xx' },
    fill: { rim: '........x..x..x.', conga: '..........xxx.xx' },
    basses: ['R.....5.5.....A.', 'R.....5.R.....5.', 'R...--5.5...--R.'],
    comps: ['x.x..x..x.x..x..', 'X..X..x-..X..x--', '--x..x....x..x-x'],
    busy: { from: 0.2, to: 0.5 },
  },
  samba: {
    metre: 'common',
    beat: { from: 0.44, to: 0.54 },
    swing: { of: 'sixteenths', from: 0.5, to: 0.55 },
    drums: {
      surdo: '-...X...-...X.-.',
      shaker: 'x--xx--xx--xx--x',
      tambourine: 'x.x..x.x.xx.x.x.',
    },
    more: { cowbell: 'x..x..xx..x..x..', snare: '--x--x-x--x-x--x' },
    fill: { snare: '....x.xxx.xxX.X.', surdo: '........X.X.X...' },
    basses: ['R..R5..5R..R5..A', 'R...5..R....5.A.'],
    comps: ['x.x..x.x.x..x.x.', '..x.xx..x.x.xx..'],
    busy: { from: 0.4, to: 0.7 },
  },
  'one drop': {
    metre: 'common',
    beat: { from: 0.58, to: 0.68 },
    swing: { of: 'sixteenths', from: 0.54, to: 0.62 },
    drums: {
      kick: '........X.......',
      rim: '........x.......',
      hat: '..x.-.x-..x.-.x.',
    },
    more: { bongo: 'x..x..-...x.x...', tambourine: '....-.......-...' },
    fill: { snare: 'x.........x.xx.X', tom: '........x..x..x.' },
    basses: ['R-..R.3.5...----', '----R.R.5.3.R.--', 'R..R..5-----3.A.'],
    comps: ['..x...x...x...x.', '--x.--xx--x.--xx', '....x.......x...'],
    busy: { from: 0.2, to: 0.5 },
  },
  afrobeat: {
    metre: 'common',
    beat: { from: 0.5, to: 0.6 },
    swing: LOOSE,
    drums: {
      kick: 'X.....x...x..x..',
      snare: '..-.x..-.x..-.x.',
      hat: 'x.xxx.xxx.xxx.xx',
      cowbell: 'x..x..x...x.x...',
    },
    more: { conga: '..x.xx....x.xx.x', shaker: 'x-x-x-x-x-x-x-x-' },
    fill: { snare: 'x..x..x.x.x.xxX.' },
    basses: ['R.R---5.R---3.A.', 'R--R--O---5.R---'],
    comps: ['x..x..--x.x...--', '--xx--x---xx--x-', '..x.x...x..x.x..'],
    busy: { from: 0.4, to: 0.7 },
  },
  breakbeat: {
    metre: 'common',
    beat: { from: 0.42, to: 0.5 },
    swing: { of: 'sixteenths', from: 0.5, to: 0.56 },
    drums: {
      kick: 'X.x.......xx....X.x.......x.....',
      snare: '....X..-.-..X..-....X..-.-....X.',
      ride: 'x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.x.',
    },
    more: { shaker: '-x-x-x-x-x-x-x-x', 'open-hat': '..........x.....' },
    fill: { snare: 'x.xxx.xx.xx.X.X.' },
    basses: ['R.......----5.A.', 'R.....R...3.5...', 'R...............'],
    comps: ['X...............', '--x.....--x..x..', 'x.....x.....x...'],
    busy: { from: 0.2, to: 0.6 },
  },
  'half time': {
    metre: 'common',
    beat: { from: 0.58, to: 0.68 },
    swing: { of: 'sixteenths', from: 0.55, to: 0.64 },
    drums: {
      kick: 'X......x..x.....',
      snare: '........X.......',
      hat: 'x.x.x.xxx.x.x.x.',
    },
    more: { rim: '...x.....-....-.', shaker: '..x...x...x...x.' },
    fill: { snare: '........X..xx.xx', kick: 'X......x..x.....' },
    basses: ['R.....--..5.R...', 'R...........3.A.', 'R..R....--5...A.'],
    comps: ['X...............', '....x.......x...', 'X.....X.....X...'],
    busy: { from: 0.15, to: 0.45 },
  },
  polka: {
    metre: 'common',
    beat: { from: 0.42, to: 0.5 },
    swing: STRAIGHT,
    drums: { kick: 'X...X...X...X...', snare: '..x...x...x...x.' },
    more: { triangle: 'x...x...x...x...', hat: '..x...x...x...x.' },
    fill: { snare: 'x.xxx.xxx.xxX...', crash: '............x...' },
    basses: ['R...5...R...5...', 'R...5...3...A...'],
    comps: ['..x...x...x...x.', '..x...xx..x...xx'],
    busy: { from: 0.45, to: 0.75 },
  },
  montuno: {
    metre: 'common',
    beat: { from: 0.48, to: 0.6 },
    swing: STRAIGHT,
    drums: {
      rim: 'x.....x.....x.......x...x.......',
      conga: '--x-..xx--x-..xx',
      bongo: 'x.-.x.-.x.-.x.-.',
    },
    more: { cowbell: 'x...x.x.x...x.x.', shaker: 'x-x-x-x-x-x-x-x-' },
    fill: { conga: '....x.xxx.xxx.X.', bongo: 'x.xxx.xx........' },
    basses: ['------5.....O...', 'R.....5.....A...', 'R.....5...R.O...'],
    comps: ['x.xx.xx.x.xx.xx.', 'X..x..x...x.x...', '..x..xx...x..xx.'],
    busy: { from: 0.35, to: 0.65 },
  },
  stride: {
    metre: 'common',
    beat: { from: 0.46, to: 0.58 },
    swing: { of: 'sixteenths', from: 0.52, to: 0.6 },
    drums: { kick: 'x.......x.......', brush: '-.x.-.x.-.x.-.x.' },
    more: { rim: '...x..x....x..x.', cowbell: 'x...............' },
    fill: { snare: '......x.x.xxX...', crash: '............x...' },
    basses: ['R...5...R...5...', 'R...3...5...A...'],
    comps: ['--x---x---x---x-', '--x---x---x-x-x-'],
    busy: { from: 0.55, to: 0.85 },
  },
  motorik: {
    metre: 'common',
    beat: { from: 0.4, to: 0.47 },
    swing: STRAIGHT,
    drums: {
      kick: 'X...x...X.x.x...',
      snare: '....X.......X...',
      hat: 'x.x.x.x.x.x.x.x.',
    },
    more: { tambourine: '..x...x...x...x.', shaker: 'x-x-x-x-x-x-x-x-' },
    fill: { tom: '....x.x.x.x.x.x.', crash: '................' },
    basses: ['R.R.R.R.R.R.R.R.', 'R.R.R.R.5.5.R.A.', 'R.O.R.O.R.O.R.O.'],
    comps: ['X...............', 'x.x.x.x.x.x.x.x.', '..x...x...x...x.'],
    busy: { from: 0.2, to: 0.5 },
  },
  trap: {
    metre: 'common',
    beat: { from: 0.42, to: 0.5 },
    swing: STRAIGHT,
    drums: {
      kick: 'X.....x...x.....X..x......x.....',
      clap: '........X.......',
      hat: 'x.x.x.x.x.x.3.x.x.x.2222x.x.x.x2',
    },
    more: { 'open-hat': '..............x.', rim: '...x......x..x..' },
    fill: { hat: '........2.2.3333', snare: '........x.x.x2x3' },
    basses: ['R.....R...O...A.', 'R.........R.3...', 'R..R......R...5.'],
    comps: ['X...............', 'x.....x.....x...', 'X.......X.......'],
    home: 'corner',
    busy: { from: 0.25, to: 0.6 },
    wornOut: 1.9,
  },
  phonk: {
    metre: 'common',
    beat: { from: 0.4, to: 0.46 },
    swing: STRAIGHT,
    drums: {
      kick: 'X..X..X...X..X..',
      clap: '....X.......X...',
      hat: 'x.x.x.x.x.x.x.xx',
    },
    more: { 'open-hat': '..x...x...x...x.', snare: '....x.......x...' },
    fill: { clap: '........x.x.x222', kick: 'X..X..X.X.X.X.X.' },
    basses: ['R..R..R...R..A..', 'R..R..O...R..5..', 'R..R..R...3..A..'],
    comps: ['X...............', '..x...x...x...x.', 'X.......X.......'],
    home: 'drift',
    busy: { from: 0.55, to: 0.85 },
    wornOut: 3.4,
  },
  thrash: {
    metre: 'common',
    beat: { from: 0.4, to: 0.46 },
    swing: STRAIGHT,
    drums: {
      'double kick': 'XxxxxxxxXxxxxxxx',
      snare: '....X.......X...',
      hat: 'x...x...x...x...',
    },
    more: { crash: 'x.......x.......', ride: '..x.x.x.x.x.x.x.' },
    fill: { snare: '........xxxxXXXX', tom: '..........xx..xx' },
    basses: ['RRRRRRRRRRRRRRRR', 'RRRRRRRRR.5.A...', 'R..RRR..RRRRR.A.'],
    comps: [
      'xxxxxxxxxxxxX...',
      'X..xxxX..xxxX.x.',
      'xxxOxxx5xxx3x.A.',
      'x.xxx.xxX...A...',
    ],
    home: 'garage',
    busy: { from: 0.45, to: 0.85 },
  },
  gallop: {
    metre: 'common',
    beat: { from: 0.42, to: 0.5 },
    swing: STRAIGHT,
    drums: {
      'double kick': 'X.xxX.xxX.xxX.xx',
      snare: '....X.......X...',
      'open-hat': 'x...x...x...x...',
    },
    more: { crash: 'x...............', ride: 'x.x.x.x.x.x.x.x.' },
    fill: { snare: '........x.xxX.XX', 'double kick': 'xxxxxxxxxxxxxxxx' },
    basses: ['R.RRR.RRR.RRR.RR', 'R.RRR.RRR.RRA.AA', 'R.RRR.RR5.55O.OO'],
    comps: ['x.xxx.xxx.xxX...', 'x.xxx.xxX...X...', 'x.xxx.xx5.xxO.A.'],
    home: 'garage',
    busy: { from: 0.4, to: 0.75 },
  },
  doom: {
    metre: 'common',
    beat: { from: 0.6, to: 0.75 },
    swing: STRAIGHT,
    drums: {
      kick: 'X.....x...x.....',
      snare: '........X.......',
      crash: 'x...............',
    },
    more: { ride: 'x...x...x...x...', 'double kick': '............xxxx' },
    fill: { tom: '........X.x.X.xx', snare: '............X...' },
    basses: ['R...........A...', 'R.......R.3.A...', 'R.....R.5.......'],
    comps: ['X...........A...', 'X.......x.x.3.A.', 'X.....x.5...O...'],
    home: 'garage',
    busy: { from: 0.1, to: 0.35 },
  },
  waltz: {
    metre: 'waltz',
    beat: { from: 0.4, to: 0.52 },
    swing: STRAIGHT,
    drums: { kick: 'x...........', brush: '....x...x...' },
    more: { triangle: 'x...........', tambourine: '....-...-...' },
    fill: { snare: '....x.x.x.xx' },
    basses: ['R...........', 'R.......5...', 'R...3...5...'],
    comps: ['----x---x---', '----x-x-x---', 'X...x...x...'],
    busy: { from: 0.15, to: 0.5 },
  },
  'jazz waltz': {
    metre: 'waltz',
    beat: { from: 0.42, to: 0.52 },
    swing: SWUNG,
    drums: { ride: 'x...x.-.x...', hat: '....x.......', kick: '-.....-.....' },
    more: { rim: '......x.....', brush: '........-...' },
    fill: { snare: '......x.x.X.' },
    basses: ['R.....5.....', 'R...3...5...', 'R...5...A...'],
    comps: ['x.....x-----', '----x-----x-', 'X...........'],
    busy: { from: 0.35, to: 0.7 },
  },
  jig: {
    metre: 'jig',
    beat: { from: 0.48, to: 0.6 },
    swing: STRAIGHT,
    drums: { kick: 'X.....x.....', tambourine: 'x.-.-.x.-.-.' },
    more: { clap: '......x.....', shaker: '-.x.x.-.x.x.' },
    fill: { snare: '......x.x.xX', tom: 'x...x.......' },
    basses: ['R.....5.....', 'R...R.5...A.', 'R.....--5.A.'],
    comps: ['--x.x.--x.x.', 'X...x.X...x.', '----x-----x-'],
    busy: { from: 0.4, to: 0.75 },
  },
  'slow six': {
    metre: 'jig',
    beat: { from: 0.58, to: 0.68 },
    swing: STRAIGHT,
    drums: {
      kick: 'X.........x.',
      snare: '......X.....',
      hat: 'x.-.-.x.-.-.',
    },
    more: { tambourine: '......x.....', ride: 'x.x.x.x.x.x.' },
    fill: { snare: '......x.xxxX', tom: '....x.......' },
    basses: ['R.........A.', 'R.....5...A.', 'R...R.5.3.A.'],
    comps: ['x.x.x.x.x.x.', 'X.....X.....', '..x.x...x.x.'],
    busy: { from: 0.15, to: 0.45 },
  },
  'bell six': {
    metre: 'jig',
    beat: { from: 0.5, to: 0.62 },
    swing: STRAIGHT,
    drums: {
      cowbell: 'x.x.xx.x.x.x',
      conga: '..x.x...x.x.',
      kick: 'x.....x.....',
    },
    more: { shaker: 'x-x-x-x-x-x-', bongo: '...x.x...x.x' },
    fill: { conga: 'x.xx.xx.xxX.' },
    basses: ['R..R..5..A..', 'R...R...5...', '--R..R--5.R.'],
    comps: ['..x..x..x..x', 'x..x..x..x..', '--x.x---x.x.'],
    busy: { from: 0.35, to: 0.65 },
  },
  habanera: {
    metre: 'tresillo',
    beat: { from: 0.6, to: 0.75 },
    swing: STRAIGHT,
    drums: { kick: 'X.....x.....x...', rim: '......-...x.x...' },
    more: { tambourine: '..x...x...x...x.', clap: '............x...' },
    fill: { snare: '......xxx.x.X.X.' },
    basses: ['R.....5...O.5...', 'R.....5.....A...', 'R.....O.....5...'],
    comps: ['x.....x.....x...', '--x...--x.x.--x.', 'X.....X.....X...'],
    busy: { from: 0.3, to: 0.6 },
  },
  seven: {
    metre: 'seven',
    beat: { from: 0.4, to: 0.5 },
    swing: STRAIGHT,
    drums: {
      kick: 'X...X...X.....',
      tambourine: '..x...x...x.x.',
      conga: 'x.-.x.-.x.-.x.',
    },
    more: { clap: '........x.....', shaker: 'x-x-x-x-x-x-x-' },
    fill: { snare: '....x.x.xxx.X.' },
    basses: ['R...5...R...A.', 'R...R...5.3.A.'],
    comps: ['..x...x...x.x.', 'x...x...x..x..', 'X...X...X.....'],
    busy: { from: 0.45, to: 0.75 },
  },
  five: {
    metre: 'five',
    beat: { from: 0.66, to: 0.78 },
    swing: STRAIGHT,
    drums: {
      ride: 'x...x.x...x.x...x...',
      kick: 'X...........x.......',
      hat: '......x.........x...',
    },
    more: { rim: '..........x.....x...', brush: '....-.....-.....-...' },
    fill: { snare: '......x...x.x.x.X.x.' },
    basses: ['R.....5.....R...A...', 'R.........5.R...5...'],
    comps: ['x-----x-----X...x---', 'X.....X.....x---x---'],
    busy: { from: 0.35, to: 0.65 },
  },
} as const satisfies Record<string, Groove>;
export type GrooveName = keyof typeof GROOVES;
