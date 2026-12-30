import { isSeenInPart } from '@/arcade/entities/game';

import { type Box, clamp, type Span } from '../../canvas';
import { CHIPS } from '../../hardware';
import type { Machine } from '../../machine';
import { breakable, type Font } from '../../type';
import type { Chosen } from './choose';

/** Where the figures stand about the board: above and below, all above, beside it, or in letters beside it. */
type Arrangement = 'bars' | 'top' | 'left' | 'right' | 'letters';

/** The part of a glass that is the game's. */
export type OnField = { field: Box };
/** A field the board lies flat on, and how large a cell of it is there. */
export type Celled = OnField & { cell: Span };

/** How a glass is shared out between a board and its figures. */
export type Layout = Celled & {
  arrangement: Arrangement;
  /** The strips the figures are on. */
  strips: readonly Box[];
};

/** How wide a column of figures is, in letters: as its machine's name takes, from the one to the other. */
const [NARROW, BROAD] = [9, 12];

/** A machine with its hardware and the letters it writes in. */
export type Equipped = Machine & Chosen & { font: Font };

/** As much as is seen at once of a board not shown whole. */
const SEEN: Span = { wide: 24, tall: 18 };

/** The least room there is beside a board of letters, in letters. */
const LETTERED = 13;

/** A glass that holds nothing but letters: the board one to a cell, and as many beside it as there is room for. */
function letteredOf(board: Span, font: Font, { wide, tall }: Span): Layout {
  const room = wide - LETTERED * font.perLetter - 14;
  const cell = {
    wide: Math.min(10, Math.floor(room / board.wide)),
    tall: Math.min(13, Math.floor((tall - 12) / board.tall)),
  };
  const field = { x: 0, y: 0, wide: board.wide * cell.wide + 12, tall };
  const from = field.wide + 4;
  return {
    arrangement: 'letters',
    field,
    cell,
    strips: [{ x: from, y: 0, wide: wide - from, tall }],
  };
}

/** The parts of a machine's glass, the board on it whole and as large as there is room for where the view shows it so. */
export function layoutOf({
  design,
  chip,
  view,
  font,
  rolls,
  words,
}: Equipped): Layout {
  const { wide, tall } = CHIPS[chip];
  const board = isSeenInPart(design.board) ? SEEN : design.board;
  if (chip === 'terminal' && view === 'above') {
    return letteredOf(board, font, { wide, tall });
  }
  const fits = view === 'above';
  // How many times as wide as tall a dot is.
  const stretch = (320 / wide) * (tall / 240);
  // The fewest lamps there are cannot spare one more between a letter and the board.
  const line = tall < 100 ? font.tall + 1 : font.leading + Number(tall === 240);
  const long = Math.max(...breakable(words.title).map((part) => part.length));
  const letters = clamp(long, NARROW, BROAD);
  const column = letters * font.perLetter + 6;
  const shares: ReadonlyArray<readonly [Arrangement, Box, readonly Box[]]> = [
    [
      'bars',
      { x: 0, y: line, wide, tall: tall - line * 2 },
      [
        { x: 0, y: 0, wide, tall: line },
        { x: 0, y: tall - line, wide, tall: line },
      ],
    ],
    [
      'top',
      { x: 0, y: line, wide, tall: tall - line },
      [{ x: 0, y: 0, wide, tall: line }],
    ],
    [
      'left',
      { x: column, y: 0, wide: wide - column, tall },
      [{ x: 0, y: 0, wide: column, tall }],
    ],
    [
      'right',
      { x: 0, y: 0, wide: wide - column, tall },
      [{ x: wide - column, y: 0, wide: column, tall }],
    ],
  ];
  const cellIn = (field: Box): number =>
    Math.floor(
      Math.min((field.wide * stretch) / board.wide, field.tall / board.tall),
    );
  const isTiny = tall < 240;
  const most = Math.max(...shares.map(([, field]) => cellIn(field)));
  const near = shares.filter(([arrangement, field]) => {
    const isAside = arrangement === 'left' || arrangement === 'right';
    if (isAside && (isTiny || !fits)) return false;
    if (isTiny && arrangement === 'bars') return false;
    return !fits || cellIn(field) >= most * 0.99;
  });
  const [arrangement, field, strips] = rolls.weighed(
    'layout',
    (near.length > 0 ? near : shares.slice(1, 2)).map((one) => [one, 1]),
  );
  const side = Math.max(2, cellIn(field));
  return {
    arrangement,
    field,
    cell: { wide: Math.max(2, Math.round(side / stretch)), tall: side },
    strips,
  };
}

/** The board's own box in the middle of the field. */
export function boardIn({ field, cell }: Layout, board: Span): Box {
  const wide = board.wide * cell.wide;
  const tall = board.tall * cell.tall;
  return {
    x: field.x + Math.floor((field.wide - wide) / 2),
    y: field.y + Math.floor((field.tall - tall) / 2),
    wide,
    tall,
  };
}
