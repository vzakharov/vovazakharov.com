import { type Canvas, fill } from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import type { Asking } from '../../scene';
import { headOf, isLitAt } from './page';

/** How many times as large as its letters an answer is at most. */
const LARGEST = 4;

/**
 * A question under its headline, and what may be answered in a row below it, the
 * chosen one lit and underlined; in Latin, for nobody to answer what they
 * cannot read.
 */
export function drawAsks(
  canvas: Canvas,
  kit: Kit,
  { headline, says, choices, chosen }: Asking,
  seconds: number,
): void {
  const { chip, plain: font } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const middle = wide / 2;
  const head = headOf({ ...kit, font }, headline);
  head.draw(canvas);
  let y = head.foot + (isFine ? 14 : 1);
  for (const [nth, line] of says.entries()) {
    for (const part of font.wrapped(line, wide - 6)) {
      const ink = nth === 0 ? INK.accent : INK.text;
      font.write(canvas, part, { x: middle, y }, { ink, align: 'middle' });
      y += font.leading;
    }
    if (isFine) y += font.leading;
  }
  if (choices.length === 0) return;

  /** All the answers in a row, a letter apart. */
  const row = choices.join(' ');
  const room = tall - y - 2;
  const fits = Math.min(
    Math.floor((wide - 6) / font.widthOf(row)),
    Math.floor(room / font.leading),
  );
  const times = Math.max(1, Math.min(LARGEST, fits));
  let x = middle - font.widthOf(row, times) / 2;
  const top = y + Math.max(0, (room - font.leading * times) >> 1);
  const isLit = isLitAt(seconds);
  for (const [nth, choice] of choices.entries()) {
    const long = font.widthOf(choice, times);
    const isChosen = nth === chosen;
    const ink = isChosen ? INK.accent : INK.dim;
    font.write(canvas, choice, { x, y: top }, { ink, times });
    if (isChosen && isLit) {
      const under = top + (font.tall + 1) * times;
      fill(canvas, { x, y: under, wide: long, tall: times }, ink);
    }
    x += font.widthOf(`${choice} `, times) + times;
  }
}
