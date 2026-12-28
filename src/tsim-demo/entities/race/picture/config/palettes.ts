import type { Who } from '../../rulebook';

/** An ink that leaves the canvas bare, so whatever is behind it shows. */
export const BARE = 'bare';

/** How one kind of spike is drawn: its middle, and a line around it if it has one. */
type SpikeInk = { core: string; rim: string | null };

/** What sets a thing off from what is under it: a spike from the wires, and lettering likewise. */
export type Edged = { edge: string };

/** What tells things apart where their colours do not come through, as on a page printed in gray. */
type Shaped = {
  /** How thick your way ahead is, in pixels, and how much is left clear on either side of it. */
  way: { width: number; clear: number };
  /** Dashes and gaps an added strand is drawn in, in pixels, or none. */
  addedDash: readonly number[];
  /** Whether the other racer is a ring, where you are a disc. */
  friendOpen: boolean;
};

/** The colours of a race, each six hex digits after a `#`, or `BARE`. */
export type Palette = Edged &
  Shaped &
  Record<Who, string> & {
    /** The dark behind everything, from its top over its middle to its bottom. */
    backdrop: readonly [string, string, string] | null;
    fog: string | null;
    /** What the far end of the track fades into. */
    veil: string | null;
    wire: string;
    /** A strand the race's lessons have added, and one they have taken away. */
    added: string;
    gone: string;
    /** Inside a neuron. */
    inside: string;
    /** The full part of a neuron's ring, and what black spikes have just emptied. */
    full: string;
    lost: string;
    flash: string;
    white: SpikeInk;
    black: SpikeInk;
    /** A spike you are about to run into. */
    danger: string;
    labelInk: string;
    wordInk: string;
  };

const NIGHT: Palette = {
  backdrop: ['#24343b', '#2f4249', '#141f25'],
  fog: '#b0c7c8',
  veil: '#3a4e55',
  wire: '#cddddb',
  added: '#7df0a8',
  gone: '#f0a3d8',
  edge: '#121c21',
  inside: '#1b2930',
  full: '#ffffff',
  lost: '#0a1114',
  flash: '#edf6f3',
  white: { core: '#ffffff', rim: null },
  black: { core: '#121c21', rim: '#ffffff' },
  danger: '#ff6b52',
  you: '#ffb545',
  friend: '#a9c8ff',
  labelInk: '#cddddb',
  wordInk: '#ffffff',
  way: { width: 2, clear: 0 },
  addedDash: [],
  friendOpen: false,
};

/** What a figure is printed on is not known here, so it stays bare, nor is it known to be in colour. */
const ON_PAPER = {
  backdrop: null,
  fog: null,
  veil: null,
  edge: BARE,
  inside: BARE,
  way: { width: 4, clear: 3 },
  addedDash: [9, 6],
  friendOpen: true,
} as const;

/** The colours of the papers' plots, for a figure among them. */
const PAPER_LIGHT: Palette = {
  ...ON_PAPER,
  wire: '#666666',
  added: '#138a4b',
  gone: '#b8388f',
  full: '#000000',
  lost: '#a3a3a3',
  flash: '#a3a3a3',
  white: { core: BARE, rim: '#000000' },
  black: { core: '#000000', rim: null },
  danger: '#6a4ce2',
  you: '#f47230',
  friend: '#257de0',
  labelInk: '#333333',
  wordInk: '#000000',
};

const PAPER_DARK: Palette = {
  ...ON_PAPER,
  wire: '#a3a3a3',
  added: '#4fd187',
  gone: '#e28bc8',
  full: '#ededed',
  lost: '#6b6b6b',
  flash: '#6b6b6b',
  white: { core: '#ededed', rim: null },
  black: { core: BARE, rim: '#ededed' },
  danger: '#9a84f5',
  you: '#f47230',
  friend: '#4a97f0',
  labelInk: '#e6e6e6',
  wordInk: '#ededed',
};

export const PALETTES = {
  night: NIGHT,
  'paper-light': PAPER_LIGHT,
  'paper-dark': PAPER_DARK,
};
