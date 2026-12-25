import type { Rolls } from '@/arcade/shared/rolls';

import type { Rgb } from '../../colour';
import {
  type Beam,
  beamOf,
  type ChipName,
  CHIPS,
  clash,
  type Copper,
  type Develop,
  type Develops,
  four,
  lamps,
  type Phosphor,
  plain,
  screened,
  segments,
  type Tint,
} from '../../hardware';
import type { Kit } from '../../kit';

const BLACK: Rgb = [0, 0, 0];

/** What a glass of one colour is lit in, and what it is when it is not. */
const PHOSPHORS: readonly Phosphor[] = [
  { lit: [70, 255, 110], unlit: [2, 16, 6] },
  { lit: [255, 178, 40], unlit: [20, 9, 0] },
  { lit: [214, 232, 255], unlit: [6, 8, 14] },
  { lit: [120, 210, 255], unlit: [2, 8, 18] },
  // Ink on paper: a tube the other way about.
  { lit: [24, 26, 22], unlit: [214, 216, 196] },
];

/** Strips of cellophane, as shares of the glass down to which each goes. */
const CELLOPHANES: ReadonlyArray<Tint['strips']> = [
  [
    [0.16, [255, 90, 80]],
    [0.72, [235, 240, 255]],
    [0.93, [90, 255, 120]],
  ],
  [
    [0.1, [120, 220, 255]],
    [0.4, [255, 220, 90]],
    [0.75, [255, 150, 210]],
  ],
];

const FOURS: ReadonlyArray<readonly Rgb[]> = [
  [BLACK, [85, 255, 255], [255, 85, 255], [255, 255, 255]],
  [BLACK, [85, 255, 85], [255, 85, 85], [255, 255, 85]],
  [
    [0, 0, 120],
    [85, 255, 255],
    [255, 85, 255],
    [255, 255, 255],
  ],
  [
    [15, 56, 15],
    [48, 98, 48],
    [139, 172, 15],
    [205, 222, 120],
  ],
];

const PAPERS: readonly Rgb[] = [
  [176, 188, 160],
  [190, 190, 178],
  [168, 186, 190],
  [200, 184, 150],
];

const phosphorOf = (rolls: Rolls): Tint => {
  const phosphor = rolls.among('phosphor', PHOSPHORS);
  const isWhite = phosphor.lit[0] === 214;
  return {
    ...phosphor,
    strips:
      isWhite && rolls.happens('strips', 0.7)
        ? rolls.among('strips/of', CELLOPHANES)
        : [],
  };
};

const ofFour = (rolls: Rolls): readonly Rgb[] => rolls.among('four', FOURS);
const paperOf = (rolls: Rolls): Rgb => rolls.among('paper', PAPERS);

/** What a tube of lines glows in, where it is one colour. */
const BEAMS: readonly Rgb[] = [
  [120, 235, 255],
  [110, 255, 140],
  [225, 235, 255],
  [255, 190, 90],
];

const beamColour = (rolls: Rolls): Rgb | null =>
  rolls.happens('beam/one', 0.35) ? rolls.among('beam', BEAMS) : null;

/** What puts a machine's picture on its glass: its canvas, and for a tube of lines what they are drawn with. */
export function tubeOf(kit: Kit): { develop: Develop; beam: Beam | null } {
  const { chip, palette, rolls } = kit;
  const { develops, wide, tall } = CHIPS[chip];
  if (develops !== 'beam') {
    return { develop: developOf(kit, develops), beam: null };
  }
  const { colours } = palette;
  const beam = beamOf({ wide, tall, colours, phosphor: beamColour(rolls) });
  const { develop } = beam;
  return { develop, beam };
}

function developOf(
  { chip, palette, rolls, view }: Kit,
  develops: Exclude<Develops, 'beam'>,
): Develop {
  switch (develops) {
    case 'plain': {
      const isDark =
        palette.hour === 'night' && view === 'above' && chip !== 'early';
      const copper = rolls.weighed<Copper>('copper', [
        ['none', 5],
        ['sky', isDark ? 1.5 : 0],
        ['bars', isDark ? 1 : 0],
      ]);
      return plain(palette, copper);
    }
    case 'clash': {
      return clash(palette);
    }
    case 'four': {
      return four(palette, ofFour(rolls));
    }
    case 'screened': {
      return screened(palette, phosphorOf(rolls));
    }
    case 'segments': {
      return segments(palette, paperOf(rolls), [28, 34, 30]);
    }
    case 'lamps': {
      return lamps(palette);
    }
    default: {
      throw new TypeError(`Not a way: ${String(develops satisfies never)}`);
    }
  }
}

/** The colour a machine's glass throws on what is near it. */
export function glowOf(kit: Kit): Rgb {
  const { cast, chip, palette, rolls } = kit;
  const own: Partial<Record<ChipName, Rgb>> = {
    green: phosphorOf(rolls).lit,
    terminal: phosphorOf(rolls).lit,
    lcd: paperOf(rolls),
    led: [255, 70, 30],
    vector: beamColour(rolls) ?? [150, 200, 255],
    office: ofFour(rolls)[1] ?? BLACK,
  };
  const ground = cast.find(({ nature }) => nature.role === 'ground');
  const row = palette.rowOf(ground?.id ?? 0);
  return own[chip] ?? palette.colours[row * 8 + 1] ?? BLACK;
}
