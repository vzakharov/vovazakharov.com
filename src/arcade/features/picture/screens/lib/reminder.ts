import { type Canvas, clamp, fill, frame } from '../../canvas';
import { INK } from '../../colour';
import { acrossFor, CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import { drawMember } from './member';
import { isLitAt, whereabouts } from './page';
import { drawRebus, picturesIn } from './rebus';
import { iconOf } from './trail';

/** How many lines of the card are said again: what the hand does, and what that is for. */
const LINES = 2;

/** Seconds the window takes to open. */
const OPENS = 0.18;

/** What there is to do, as the last line has it. */
const GO = 'PRESS TO GO ON';

/**
 * Opens a window over a board somebody has just come into: what they are inside
 * of, and the first lines of the card again, as many as the glass has room for
 * with the board still to be seen round it.
 */
export function drawReminder(canvas: Canvas, kit: Kit, seconds: number): void {
  const { chip, font, fine, outers, words, layout } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const edge = isFine ? 7 : 2;
  const icon = iconOf(kit, { wide, tall });
  const most = Math.floor(wide * (isFine ? 0.74 : 1)) - edge * 2;
  const aside = icon.wide + 4;
  const head = whereabouts(kit, most) ?? '';

  const side = isFine ? 18 : 0;
  const size = {
    wide: Math.round(acrossFor(side, { wide, tall })),
    tall: side,
    between: 4,
  };
  const step = fine.tall + 3;
  const said = words.card.slice(0, isFine ? LINES : 0).map((line) => {
    const pictures = picturesIn(line.shows);
    const lines = fine.wrapped(line.says, most);
    return { pictures, lines, tall: size.tall + 3 + lines.length * step + 5 };
  });
  const long = font.widthOf(head);
  const isPictured = long + aside * 2 <= most;
  const longest = Math.max(
    long + (isPictured ? aside * 2 : 0),
    fine.widthOf(GO),
    ...said.flatMap(({ lines, pictures }) => [
      ...lines.map((line) => fine.widthOf(line)),
      pictures.length * (size.wide + size.between),
    ]),
  );
  const deep = said.reduce((sum, line) => sum + line.tall, font.leading + 5);
  const box = { wide: longest + edge * 2, tall: deep + step + edge * 2 };

  const open = clamp(seconds / OPENS);
  // Over the board, as far as there is glass beside it.
  const over = layout.field.x + layout.field.wide / 2;
  const middle = clamp(over, box.wide / 2, wide - box.wide / 2);
  const shown = {
    x: Math.round(middle - (box.wide * open) / 2),
    y: Math.round((tall - box.tall * open) / 2),
    wide: Math.round(box.wide * open),
    tall: Math.round(box.tall * open),
  };
  fill(canvas, shown, INK.box);
  frame(canvas, shown, INK.accent);
  if (open < 1) return;

  let y = shown.y + edge;
  const outer = outers.at(-1);
  if (isPictured && outer !== undefined) {
    const pose = { strides: Math.floor(seconds * 4), faces: 0 };
    for (const x of [middle - long / 2 - aside, middle + long / 2 + 4]) {
      drawMember(canvas, kit, outer, { x, y: y - 1, ...icon }, pose);
    }
  }
  font.write(
    canvas,
    head,
    { x: middle, y },
    { ink: INK.accent, align: 'middle' },
  );
  y += font.leading + 5;
  for (const { pictures, lines } of said) {
    const broad = pictures.length * (size.wide + size.between) - size.between;
    const at = { x: middle - broad / 2, y };
    drawRebus(canvas, kit, pictures, at, size, seconds);
    y += size.tall + 3;
    for (const line of lines) {
      fine.write(
        canvas,
        line,
        { x: middle, y },
        { ink: INK.text, align: 'middle' },
      );
      y += step;
    }
    y += 5;
  }
  if (!isLitAt(seconds)) return;
  fine.write(canvas, GO, { x: middle, y }, { ink: INK.other, align: 'middle' });
}
