import type { Rolls } from '@/arcade/shared/rolls';
import type { Tongue } from '@/arcade/shared/tongue';
import type { Design } from '@/arcade/entities/game';

import {
  type GunName,
  GUNS,
  type Hour,
  type Palette,
  paletteOf,
} from '../../colour';
import { type ChipName, CHIPS } from '../../hardware';
import { EYES, OUTLINES, SHADINGS, type Sheet, sheetOf } from '../../sprites';
import { type Tiling, tilingOf } from '../../tiles';
import {
  FILLS,
  type Font,
  fontOf,
  type Lettering,
  PENS,
  STANCES,
} from '../../type';
import type { Machine } from '../model/machine';
import { castOf, type Member } from './cast';
import { chosen, type View } from './choose';
import { type Layout, layoutOf } from './layout';

/** What is not left to the dice: hardware or a view asked for by name. */
export type Fixed = { chip?: ChipName; view?: View };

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
  lettering: Lettering;
  layout: Layout;
  goes: Goes;
  /** `english` as the machine says it. */
  say: (english: string) => string;
  /**
   * One of several ways of saying a thing, thrown under `name`. A machine with
   * a tongue of its own has the first alone, for its words are found out by
   * their coming again.
   */
  phrase: (name: string, ways: readonly [string, ...string[]]) => string;
  /** Whether its lines run from right to left. */
  isBack: boolean;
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
  tongue: Tongue | null,
  rolls: Rolls,
  { isSmall, isWide, isWire }: Record<'isSmall' | 'isWide' | 'isWire', boolean>,
): Font {
  const isBold = !isSmall && !isWire && rolls.happens('bold', 0.6);
  return fontOf({
    tongue,
    // Of dots twice as wide as tall, a letter has fewer.
    wide: isSmall ? 4 : isWide ? 4 : isBold ? rolls.among('wide', [6, 7]) : 5,
    tall: isSmall ? 5 : isWide ? 8 : rolls.among('tall', [7, 7, 8]),
    stem: isBold && !isWide ? 2 : 1,
    bar: isBold && !isWide ? rolls.among('bar', [1, 1, 2]) : 1,
    leans: !isBold && !isSmall && !isWide && rolls.happens('leans', 0.2),
    square: rolls.happens('square', 0.4),
    waist: rolls.among('waist', [2, 3, 3, 3, 4]),
  });
}

const letteringOf = (
  tongue: Tongue | null,
  rolls: Rolls,
  isSmall: boolean,
): Omit<Lettering, 'isWire'> => ({
  tongue,
  pen: rolls.among('pen', PENS),
  square: rolls.happens('square', 0.5),
  waist: rolls.among('waist', [2, 3, 3, 4]),
  stem: rolls.among('stem', [0.55, 0.75, 0.95]),
  bar: rolls.among('bar', [0.5, 0.7, 0.85]),
  lean: rolls.among('lean', [0, 0, 0.18, -0.1]),
  stance: rolls.among('stance', STANCES),
  fill: rolls.among('fill', FILLS),
  rim: isSmall ? 0 : rolls.among('rim', [0, 1, 1, 2]),
  depth: isSmall ? 1 : rolls.among('depth', [0, 2, 4, 6]),
  across: rolls.among('across', [1, -1, 0]),
  down: 1,
});

/** What `machine` looks like, the hardware as `fixed` where that is said. */
export function kitOf(machine: Machine, fixed: Fixed = {}): Kit {
  const { design, rolls, tongue } = machine;
  const own = chosen(design, rolls);
  const [chip, view] = [fixed.chip ?? own.chip, fixed.view ?? own.view];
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
      slack: rolls.among('slack', [0.9, 1.3, 1.9]),
      isWire,
    },
    rolls.under('sheet'),
  );
  const isSmall = tall < 240;
  const say = (english: string): string =>
    tongue === null ? english.toUpperCase() : tongue.say(english);
  const font = faceOf(tongue, rolls.under('font'), {
    isSmall,
    isWide: wide < 320 && !isSmall,
    isWire,
  });
  return {
    ...machine,
    chip,
    view,
    palette,
    sheet,
    tiling: tilingOf(rolls.among('round', isSmall ? [0, 1] : [0, 2, 3, 4])),
    cast: castOf(machine, isWire),
    font,
    lettering: {
      ...letteringOf(tongue, rolls.under('logo'), isSmall),
      isWire,
    },
    goes: goesOf(design),
    say,
    phrase: (name, ways) =>
      tongue === null ? rolls.among(name, ways) : say(ways[0]),
    isBack: tongue?.runs === 'left',
    isWire,
    layout: layoutOf({ design, chip, view, font, rolls }),
  };
}
