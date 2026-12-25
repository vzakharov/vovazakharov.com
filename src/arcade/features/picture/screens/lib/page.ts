import { type Canvas, fill } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';

/** Writes a heading over a page the way the machine's maker likes them; answers where the page goes on. */
export function drawHead(canvas: Canvas, kit: Kit, english: string): number {
  const { font, rolls, tongue } = kit;
  const text = tongue.say(english);
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  const scale = isFine && font.widthOf(text, 2) < wide - 24 ? 2 : 1;
  const y = isFine ? 9 : 1;
  const deep = font.leading * scale;
  if (rolls.happens('page/band', 0.5)) {
    fill(canvas, { x: 0, y: y - 4, wide, tall: deep + 4 }, INK.panel);
  }
  font.write(
    canvas,
    text,
    { x: wide / 2, y },
    { ink: INK.accent, align: 'middle', scale, shadow: INK.black },
  );
  return y + deep + (isFine ? 6 : 0);
}
