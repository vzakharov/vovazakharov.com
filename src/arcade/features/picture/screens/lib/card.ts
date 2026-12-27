import type { WithTall } from '@/kernel/shared/typings';

import { type Canvas, fill, frame } from '../../canvas';
import { INK } from '../../colour';
import { acrossFor, CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import type { Among } from '../../scene';
import type { Font } from '../../type';
import { headOf, whereabouts } from './page';
import { drawRebus, picturesIn, type Pitch } from './rebus';
import { iconOf, trailOf } from './trail';

/** One thing to know: its rebus, and the same in words, line by line. */
type Row = WithTall & {
  pictures: ReturnType<typeof picturesIn>;
  lines: string[];
};

/** A page of a card, and how it is set for all of it to be on the glass. */
type Page = {
  rows: Row[];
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

/** A card on as few pages as may be, and on those in the largest letters and pictures there is room for. */
function pagesOf({ words, font, fine }: Kit, room: Room): Page[] {
  const { wide, tall, aspect, between, largest, smallest } = room;
  const all = words.card.map(({ shows, says }) => ({
    pictures: picturesIn(shows),
    says,
  }));
  const longest = Math.max(1, ...all.map(({ pictures }) => pictures.length));
  const broadest = Math.floor((wide + between) / longest / aspect - between);
  const from = Math.min(largest, broadest);
  const least = Math.min(from, smallest);
  const setIn = (
    said: typeof all,
    letters: Font,
    side: number,
    lineGap = 3,
  ): Page => {
    const lineStep = letters.tall + lineGap;
    return {
      letters,
      lineStep,
      size: {
        wide: Math.max(4, Math.round(side * aspect)),
        tall: side,
        between,
      },
      rows: said.map(({ pictures, says }): Row => {
        const lines = letters.wrapped(says, wide);
        return { pictures, lines, tall: side + 3 + lines.length * lineStep };
      }),
    };
  };
  const isHeld = ({ rows }: Page): boolean => {
    let deep = 0;
    for (const row of rows) deep += row.tall + APART;
    return deep <= tall;
  };
  for (let perPage = Math.max(1, all.length); perPage > 0; perPage -= 1) {
    const parts = Array.from(
      { length: Math.ceil(all.length / perPage) },
      (_, n) => all.slice(n * perPage, (n + 1) * perPage),
    );
    for (const letters of [font, fine]) {
      for (let side = from; side >= least; side -= 1) {
        const pages = parts.map((said) => setIn(said, letters, side));
        if (pages.every((page) => isHeld(page))) return pages;
      }
    }
  }
  // Where one thing takes more than a page of few dots, that one is set closer, and its pictures smaller.
  return all.map((one) => {
    const page = setIn([one], fine, least);
    return isHeld(page) ? page : setIn([one], fine, least - 3, 1);
  });
}

/** For how many seconds each page of a card with several stands. */
export const PAGE_STANDS = 4.5;

/** A machine's card: how many pages it has, and what paints the one whose turn it is. */
export type Card = {
  pages: number;
  draw: (
    canvas: Canvas,
    closing: string,
    seconds: number,
    among?: Among,
  ) => void;
};

/**
 * How it is played, told in pictures: a line of them for each thing to know,
 * so that whoever reads no word of it can play.
 */
export function cardOf(kit: Kit): Card {
  const { chip, font, fine, rolls } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const heading =
    whereabouts(kit, wide) ??
    kit.phrase('page/head', ['HOW TO PLAY', 'INSTRUCTIONS', 'MISSION']);
  const top = headOf(kit, heading).foot;
  const foot = tall - (isFine ? font.leading + 3 : 0);
  const edge = isFine ? Math.round(wide / 26) : 2;
  const pages = pagesOf(kit, {
    wide: wide - edge * 2,
    tall: foot - top,
    aspect: acrossFor(1, { wide, tall }),
    between: isFine ? 5 : 2,
    largest: isFine ? 30 : 16,
    smallest: isFine ? 17 : 9,
  });
  const isMiddle = rolls.happens('page/middle', 0.4);

  const drawRow = (
    canvas: Canvas,
    { size, letters, lineStep }: Page,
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
  const trail = trailOf(kit, iconOf(kit, { wide, tall }));
  const mark = isFine ? 4 : 2;
  /** Which page it is of `all`, as a mark for each in the lowest corner, low for any but that. */
  const drawMarks = (canvas: Canvas, page: number, all: number): void => {
    for (let n = 0; n < all; n += 1) {
      const x = wide - edge - (all - n) * (mark + 1);
      const high = n === page ? mark : mark / 2;
      const box = { x, y: tall - 1 - high, wide: mark, tall: high };
      fill(canvas, box, n === page ? INK.text : INK.dim);
    }
  };

  return {
    pages: pages.length,
    draw: (canvas, closing, seconds, among) => {
      const { before, altogether } = among ?? {
        before: 0,
        altogether: pages.length,
      };
      // Few dots have no line to spare at the foot: the one over the page says both by turns.
      const isHeld = !isFine && font.widthOf(closing) <= wide;
      const isLate = seconds % PAGE_STANDS > PAGE_STANDS / 2;
      headOf(kit, isHeld && isLate ? closing : heading).draw(canvas);
      const nth = Math.floor(seconds / PAGE_STANDS) % pages.length;
      const page = pages[nth];
      if (page === undefined) return;
      const { rows } = page;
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
        drawRow(canvas, page, row, y, seconds);
        y += row.tall + spare;
      }
      if (altogether > 1) drawMarks(canvas, before + nth, altogether);
      if (!isFine) return;
      trail.draw(canvas, { x: edge, y: tall - font.leading });
      const said = fine.wrapped(closing, wide - 8)[0] ?? '';
      const at = { x: wide / 2, y: tall - fine.leading };
      fine.write(canvas, said, at, { ink: INK.other, align: 'middle' });
    },
  };
}
