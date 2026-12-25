import { type Canvas, fill, frame, type WithTall } from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import type { Font } from '../../type';
import { headOf } from './page';
import { drawRebus, picturesIn, type Pitch } from './rebus';

/** One thing to know: its rebus, and the same in words, line by line. */
type Row = WithTall & {
  pictures: ReturnType<typeof picturesIn>;
  lines: string[];
};

/** How a card is set: so many rows to a page, all to be read to their end. */
type Setting = {
  pages: Row[][];
  letters: Font;
  size: Pitch;
  /** How far apart the lines of one row's words are. */
  lineStep: number;
};

type Room = Pitch & {
  /** How many times as wide as tall a picture is in dots, to be square to the eye. */
  aspect: number;
  /** How large a picture may be, and has to be to be told what it is. */
  largest: number;
  smallest: number;
};

/** How many dots there are between a row's words and the next one's pictures, at least. */
const APART = 4;

/** The setting with the fewest pages, and of those the largest letters and the largest pictures there is room for. */
function settingOf({ words, font, fine }: Kit, room: Room): Setting {
  const { wide, tall, aspect, between, largest, smallest } = room;
  const all = words.card.map(({ shows, says }) => ({
    pictures: picturesIn(shows),
    says,
  }));
  const longest = Math.max(1, ...all.map(({ pictures }) => pictures.length));
  const broadest = Math.floor((wide + between) / longest / aspect - between);
  const setIn = (letters: Font, side: number, perPage: number): Setting => {
    const lineStep = letters.tall + 3;
    const rows = all.map(({ pictures, says }): Row => {
      const lines = letters.wrapped(says, wide);
      return { pictures, lines, tall: side + 3 + lines.length * lineStep };
    });
    return {
      letters,
      lineStep,
      size: {
        wide: Math.max(4, Math.round(side * aspect)),
        tall: side,
        between,
      },
      pages: Array.from({ length: Math.ceil(rows.length / perPage) }, (_, n) =>
        rows.slice(n * perPage, (n + 1) * perPage),
      ),
    };
  };
  const isHeld = ({ pages }: Setting): boolean =>
    pages.every((rows) => {
      let deep = 0;
      for (const row of rows) deep += row.tall + APART;
      return deep <= tall;
    });
  const from = Math.min(largest, broadest);
  for (let perPage = Math.max(1, all.length); perPage > 0; perPage -= 1) {
    for (const letters of [font, fine]) {
      for (let side = from; side >= Math.min(from, smallest); side -= 1) {
        const setting = setIn(letters, side, perPage);
        if (isHeld(setting)) return setting;
      }
    }
  }
  return setIn(fine, Math.min(from, smallest), 1);
}

/** For how many seconds each page of a card with several stands. */
export const PAGE_STANDS = 4.5;

/** A machine's card: how many pages it has, and what paints the one whose turn it is. */
export type Card = {
  pages: number;
  draw: (canvas: Canvas, kin: string, seconds: number) => void;
};

/**
 * How it is played, told in pictures: a line of them for each thing to know,
 * so that whoever reads no word of it can play.
 */
export function cardOf(kit: Kit): Card {
  const { chip, font, fine, rolls } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const heading = kit.phrase('page/head', [
    'HOW TO PLAY',
    'INSTRUCTIONS',
    'MISSION',
  ]);
  const top = headOf(kit, heading).foot;
  const foot = tall - (isFine ? font.leading + 3 : 0);
  const edge = isFine ? Math.round(wide / 26) : 2;
  const setting = settingOf(kit, {
    wide: wide - edge * 2,
    tall: foot - top,
    aspect: (wide * 3) / (tall * 4),
    between: isFine ? 5 : 2,
    largest: isFine ? 30 : 16,
    smallest: isFine ? 17 : 9,
  });
  const { pages, size, lineStep, letters } = setting;
  const isMiddle = rolls.happens('page/middle', 0.4);

  const drawRow = (
    canvas: Canvas,
    row: Row,
    y: number,
    seconds: number,
  ): void => {
    const long =
      row.pictures.length * (size.wide + size.between) - size.between;
    const x = isMiddle ? (wide - long) / 2 : edge;
    drawRebus(canvas, kit, row.pictures, { x, y: y + 1 }, size, seconds);
    for (const [nth, line] of row.lines.entries()) {
      const at = {
        x: isMiddle ? wide / 2 : edge,
        y: y + size.tall + 4 + nth * lineStep,
      };
      const align = isMiddle ? 'middle' : 'left';
      letters.write(canvas, line, at, { ink: INK.text, align });
    }
  };
  /** Which page it is, as a mark for each in the lowest corner. */
  const drawMarks = (canvas: Canvas, page: number): void => {
    const mark = isFine ? 4 : 2;
    for (const n of pages.keys()) {
      const x = wide - (pages.length - n) * (mark + 1);
      const box = { x, y: tall - mark, wide: mark, tall: mark };
      fill(canvas, box, n === page ? INK.text : INK.sky + 12);
    }
  };

  return {
    pages: pages.length,
    draw: (canvas, kin, seconds) => {
      headOf(kit, heading).draw(canvas);
      const page = Math.floor(seconds / PAGE_STANDS) % pages.length;
      const rows = pages[page] ?? [];
      let deep = 0;
      for (const row of rows) deep += row.tall;
      const spare = Math.min(14, Math.floor((foot - top - deep) / rows.length));
      const isBoxed = isFine && spare >= 5 && rolls.happens('page/boxed', 0.5);
      let y = top + (isBoxed ? 2 : 0);
      for (const [n, row] of rows.entries()) {
        if (isBoxed) {
          const box = {
            x: edge - 5,
            y: y - 2,
            wide: wide - edge * 2 + 10,
            tall: row.tall + spare - 2,
          };
          if (n % 2 === 0) fill(canvas, box, INK.panel);
          frame(canvas, box, INK.dim);
        }
        drawRow(canvas, row, y, seconds);
        y += row.tall + spare;
      }
      if (pages.length > 1) drawMarks(canvas, page);
      if (!isFine) return;
      const said = fine.wrapped(kin, wide - 8)[0] ?? '';
      const at = { x: wide / 2, y: tall - fine.leading };
      fine.write(canvas, said, at, { ink: INK.other, align: 'middle' });
    },
  };
}
