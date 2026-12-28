import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import type { Wiry } from '../../canvas';
import { castOf } from '../../cast';
import { type GunName, GUNS, type Hour, lent, paletteOf } from '../../colour';
import { EYES } from '../../growth';
import { type ChipName, CHIPS, type Develops } from '../../hardware';
import type { Machine } from '../../machine';
import { OUTLINES, SHADINGS, sheetOf, type SpriteSheet } from '../../sprites';
import { type Tiling, tilingOf } from '../../tiles';
import {
  FILLS,
  type Font,
  fontOf,
  type Glyphs,
  type Lettering,
  PENS,
  STANCES,
} from '../../type';
import { chosen, type Fixed, type Vantage } from './choose';
import { type Equipped, type Layout, layoutOf } from './layout';
import { type Lent, lentOf, type Outer, type Troupe } from './outer';

/** Which way a board goes on past its edges, in again at the far side. */
type Goes = { across: boolean; along: boolean };
export type Looping = { goes: Goes };

/** All that is a machine's own in how it looks. */
export type Kit = Equipped &
  Looping &
  Troupe &
  Wiry & {
    sheet: SpriteSheet;
    tiling: Tiling;
    /** Its letters at their narrowest, for what is long. */
    fine: Font;
    /** `font` in Latin, whatever the machine is lettered in, for what has to be understood. */
    plain: Font;
    lettering: Lettering;
    layout: Layout;
    /** What its game is inside of, the outermost first. */
    outers: readonly Lent[];
    /** Whether no wall of the board's own shows where it ends. */
    isBare: boolean;
    /** One of several ways of saying a thing, thrown under `name`. */
    phrase: (name: string, ways: readonly [string, ...string[]]) => string;
  };

const goesOf = ({ laws: { edges } }: Design): Goes => {
  const both = edges === 'wrap' || edges === 'twist';
  return { across: both || edges === 'tube', along: both };
};

const hourOf = (chip: ChipName, view: Vantage, rolls: Rolls): Hour => {
  if (CHIPS[chip].monitor !== 'raster' || chip === 'office') return 'night';
  const isIndoors = view === 'tunnel' || view === 'cockpit';
  return rolls.weighed<Hour>('hour', [
    ['night', 6],
    ['dusk', 3],
    ['day', isIndoors ? 0 : 2],
  ]);
};

/** The letters of a ROM, no wider than `room` dots each. */
function faceOf(
  glyphs: Glyphs | null,
  rolls: Rolls,
  { isSmall, isWide, isWire }: Record<'isSmall' | 'isWide' | 'isWire', boolean>,
): Font {
  const isBold = !isSmall && !isWire && rolls.happens('bold', 0.6);
  return fontOf({
    glyphs,
    // Of dots twice as wide as tall, a letter has fewer.
    wide: isSmall ? 4 : isWide ? 4 : isBold ? rolls.among('wide', [6, 7]) : 5,
    tall: isSmall ? 5 : isWide ? 8 : rolls.among('tall', [7, 7, 8]),
    stem: isBold && !isWide ? 2 : 1,
    // A stroke across twice as deep leaves no room between three of them.
    bar: 1,
    leans: !isBold && !isSmall && !isWide && rolls.happens('leans', 0.2),
    square: rolls.happens('square', 0.4),
    // With a lower waist an 8 is a 9, and a bold B is a Q.
    waist: isSmall ? 3 : rolls.among('waist', [2, 3, 3, 3]),
  });
}

const fineOf = (glyphs: Glyphs | null, rolls: Rolls): Font =>
  fontOf({
    glyphs,
    wide: 5,
    tall: 7,
    stem: 1,
    bar: 1,
    leans: false,
    square: rolls.happens('square', 0.4),
    waist: 3,
  });

const letteringOf = (
  glyphs: Glyphs | null,
  rolls: Rolls,
  isCoarse: boolean,
): Lettering => ({
  glyphs,
  pen: rolls.among('pen', PENS),
  square: rolls.happens('square', 0.5),
  waist: rolls.among('waist', [2, 3, 3, 4]),
  stem: rolls.among('stem', [0.55, 0.75, 0.95]),
  bar: rolls.among('bar', [0.5, 0.7, 0.85]),
  slant: rolls.among('lean', [0, 0, 0.18, -0.1]),
  stance: rolls.among('stance', STANCES),
  // A pattern takes more dots than a letter has where they are few.
  fill: rolls.among('fill', isCoarse ? ['fade', 'split'] : FILLS),
  edging: isCoarse ? 0 : rolls.among('rim', [0, 1, 1, 2]),
  back: isCoarse ? 1 : rolls.among('depth', [0, 2, 4, 6]),
  sideways: rolls.among('across', [1, -1, 0]),
});

/** What a sign does without where the hardware would make holes in its letters of it. */
const PLAINER: Partial<Record<Develops, Partial<Lettering>>> = {
  screened: { fill: 'fade' },
  clash: { fill: 'split', edging: 0, back: 2 },
  beam: { stance: 'flat', edging: 0, back: 2 },
};

/** What `machine` looks like, the hardware as `fixed` where that is said, and its game inside of `within`. */
export function kitOf(
  machine: Machine,
  fixed: Fixed = {},
  within: readonly Outer[] = [],
): Kit {
  const { design, rolls, glyphs } = machine;
  const { chip, view } = chosen(design, rolls, fixed);
  const { gun, wide, tall } = CHIPS[chip];
  const guns: readonly GunName[] =
    chip === 'board' ? ['steps', 'steps', 'four', 'free'] : [gun];
  const outers = lentOf(within);
  const inks = paletteOf(design, rolls.under('colour'), {
    gun: GUNS[rolls.among('gun', guns)],
    hour: hourOf(chip, view, rolls),
    vivid: rolls.among('vivid', [0.75, 1, 1.15, 1.3]),
  });
  const palette = lent(
    inks,
    outers.map(({ dyes }) => dyes),
  );
  const isWire = CHIPS[chip].monitor === 'vector';
  const sheet = sheetOf(
    {
      eyes: rolls.among('eyes', EYES),
      shading: wide < 320 ? 'flat' : rolls.among('shading', SHADINGS),
      outline:
        wide < 320 || CHIPS[chip].monitor !== 'raster'
          ? null
          : palette.hour === 'night'
            ? rolls.among('outline', OUTLINES)
            : 6,
      tells:
        wide < 320
          ? 'none'
          : CHIPS[chip].monitor === 'raster'
            ? 'rims'
            : 'hollow',
      stray: rolls.among('slack', [0.9, 1.3, 1.9]),
      isWire,
    },
    rolls.under('sheet'),
  );
  const isSmall = tall < 240;
  const dice = rolls.under('font');
  const fontsIn = (own: Glyphs | null) => {
    const usual = faceOf(own, dice, {
      isSmall,
      isWide: wide < 320 && !isSmall,
      isWire,
    });
    const fine = wide < 320 ? usual : fineOf(own, dice);
    // On a glass of letters there is one to a cell, and never room enough beside them.
    return { font: chip === 'terminal' ? fine : usual, fine };
  };
  const { font, fine } = fontsIn(glyphs);
  return {
    ...machine,
    chip,
    view,
    palette,
    outers,
    sheet,
    tiling: tilingOf(rolls.among('round', isSmall ? [0, 1] : [0, 2, 3, 4])),
    cast: castOf(machine, isWire),
    font,
    fine,
    plain: glyphs === null ? font : fontsIn(null).font,
    lettering: {
      ...letteringOf(glyphs, rolls.under('logo'), wide < 320),
      ...PLAINER[CHIPS[chip].develops],
    },
    goes: goesOf(design),
    isBare: design.laws.edges !== 'wall' || design.board.wall === 0,
    phrase: (name, ways) => rolls.among(name, ways),
    isWire,
    layout: layoutOf({ ...machine, chip, view, font }),
  };
}
