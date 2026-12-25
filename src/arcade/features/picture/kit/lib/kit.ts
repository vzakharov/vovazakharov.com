import type { Rolls } from '@/arcade/shared/rolls';
import type { Design } from '@/arcade/entities/game';

import {
  type GunName,
  GUNS,
  type Hour,
  type Palette,
  paletteOf,
} from '../../colour';
import { type ChipName, CHIPS, type Develops } from '../../hardware';
import { EYES, OUTLINES, SHADINGS, type Sheet, sheetOf } from '../../sprites';
import { type Tiling, tilingOf } from '../../tiles';
import {
  FILLS,
  type Font,
  fontOf,
  type Lettering,
  PENS,
  STANCES,
  type Glyphs,
} from '../../type';
import type { Machine } from '../model/machine';
import { castOf, type Member } from './cast';
import { chosen, type Fixed, type View } from './choose';
import { type Layout, layoutOf } from './layout';

/** Which way a board goes on past its edges, in again at the far side. */
export type Goes = { across: boolean; along: boolean };

/** All that is a machine's own in how it looks. */
export type Kit = Machine & {
  chip: ChipName;
  view: View;
  palette: Palette;
  sheet: Sheet;
  tiling: Tiling;
  cast: readonly Member[];
  font: Font;
  /** Its letters at their narrowest, for what is long. */
  fine: Font;
  lettering: Lettering;
  layout: Layout;
  goes: Goes;
  /** One of several ways of saying a thing, thrown under `name`. */
  phrase: (name: string, ways: readonly [string, ...string[]]) => string;
  /** Whether its tube draws lines, not dots. */
  isWire: boolean;
};

const goesOf = ({ laws: { edges } }: Design): Goes => {
  const both = edges === 'wrap' || edges === 'twist';
  return { across: both || edges === 'tube', along: both };
};

const hourOf = (chip: ChipName, view: View, rolls: Rolls): Hour => {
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
    waist: isSmall ? 3 : rolls.among('waist', [2, 3, 3, 3, 4]),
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
): Omit<Lettering, 'isWire'> => ({
  glyphs,
  pen: rolls.among('pen', PENS),
  square: rolls.happens('square', 0.5),
  waist: rolls.among('waist', [2, 3, 3, 4]),
  stem: rolls.among('stem', [0.55, 0.75, 0.95]),
  bar: rolls.among('bar', [0.5, 0.7, 0.85]),
  lean: rolls.among('lean', [0, 0, 0.18, -0.1]),
  stance: rolls.among('stance', STANCES),
  // A pattern takes more dots than a letter has where they are few.
  fill: rolls.among('fill', isCoarse ? ['fade', 'split'] : FILLS),
  rim: isCoarse ? 0 : rolls.among('rim', [0, 1, 1, 2]),
  depth: isCoarse ? 1 : rolls.among('depth', [0, 2, 4, 6]),
  across: rolls.among('across', [1, -1, 0]),
  down: 1,
});

/** What a sign does without where the hardware would make holes in its letters of it. */
const PLAINER: Partial<Record<Develops, Partial<Lettering>>> = {
  screened: { fill: 'fade' },
  clash: { fill: 'split', rim: 0, depth: 2 },
  beam: { stance: 'flat', rim: 0, depth: 2 },
};

/** What `machine` looks like, the hardware as `fixed` where that is said. */
export function kitOf(machine: Machine, fixed: Fixed = {}): Kit {
  const { design, rolls, glyphs } = machine;
  const { chip, view } = chosen(design, rolls, fixed);
  const { gun, wide, tall } = CHIPS[chip];
  const guns: readonly GunName[] =
    chip === 'board' ? ['steps', 'steps', 'four', 'free'] : [gun];
  const palette = paletteOf({
    design,
    gun: GUNS[rolls.among('gun', guns)],
    hour: hourOf(chip, view, rolls),
    vivid: rolls.among('vivid', [0.75, 1, 1.15, 1.3]),
    rolls: rolls.under('colour'),
  });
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
      slack: rolls.among('slack', [0.9, 1.3, 1.9]),
      isWire,
    },
    rolls.under('sheet'),
  );
  const isSmall = tall < 240;
  const dice = rolls.under('font');
  const usual = faceOf(glyphs, dice, {
    isSmall,
    isWide: wide < 320 && !isSmall,
    isWire,
  });
  const fine = wide < 320 ? usual : fineOf(glyphs, dice);
  // On a glass of letters there is one to a cell, and never room enough beside them.
  const font = chip === 'terminal' ? fine : usual;
  return {
    ...machine,
    chip,
    view,
    palette,
    sheet,
    tiling: tilingOf(rolls.among('round', isSmall ? [0, 1] : [0, 2, 3, 4])),
    cast: castOf(machine, isWire),
    font,
    fine,
    lettering: {
      ...letteringOf(glyphs, rolls.under('logo'), wide < 320),
      ...PLAINER[CHIPS[chip].develops],
      isWire,
    },
    goes: goesOf(design),
    phrase: (name, ways) => rolls.among(name, ways),
    isWire,
    layout: layoutOf({ design, chip, view, font, rolls }),
  };
}
