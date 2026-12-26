import type { Span } from '../../canvas';
import type { GunName } from '../../colour';

/** What a machine's glass is, which is what its cabinet and its sound go by. */
type Monitor = 'raster' | 'mono' | 'vector' | 'lcd' | 'led';

/** How a chip's inks become light. */
export type Develops =
  | 'plain'
  /** Two colours to every square of eight dots. */
  | 'clash'
  /** Four colours in all, and screens of two of them. */
  | 'four'
  /** One colour, lit or not. */
  | 'screened'
  | 'segments'
  | 'lamps'
  /** Lines, not dots. */
  | 'beam';

export type WithMonitor = { monitor: Monitor };

type Chip = Span & WithMonitor & { gun: GunName; develops: Develops };

/** The hardware there is: how many dots its canvas has, and what it makes of them. */
export const CHIPS = {
  /** A board made for one game, with money spent on it. */
  board: {
    wide: 320,
    tall: 240,
    monitor: 'raster',
    gun: 'steps',
    develops: 'plain',
  },
  /** The same, a few years before. */
  early: {
    wide: 320,
    tall: 240,
    monitor: 'raster',
    gun: 'eight',
    develops: 'plain',
  },
  blocks: {
    wide: 160,
    tall: 120,
    monitor: 'raster',
    gun: 'four',
    develops: 'plain',
  },
  /** Dots twice as wide as tall. */
  bricks: {
    wide: 160,
    tall: 240,
    monitor: 'raster',
    gun: 'four',
    develops: 'plain',
  },
  home: {
    wide: 320,
    tall: 240,
    monitor: 'raster',
    gun: 'eight',
    develops: 'clash',
  },
  office: {
    wide: 320,
    tall: 240,
    monitor: 'raster',
    gun: 'steps',
    develops: 'four',
  },
  green: {
    wide: 320,
    tall: 240,
    monitor: 'mono',
    gun: 'free',
    develops: 'screened',
  },
  terminal: {
    wide: 320,
    tall: 240,
    monitor: 'mono',
    gun: 'free',
    develops: 'screened',
  },
  vector: {
    wide: 320,
    tall: 240,
    monitor: 'vector',
    gun: 'free',
    develops: 'beam',
  },
  lcd: {
    wide: 320,
    tall: 240,
    monitor: 'lcd',
    gun: 'free',
    develops: 'segments',
  },
  led: { wide: 80, tall: 60, monitor: 'led', gun: 'eight', develops: 'lamps' },
} satisfies Record<string, Chip>;
export type ChipName = keyof typeof CHIPS;
