import { type Canvas, fill } from '../../canvas';
import { INK } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';

/** Whether what blinks for whoever is at the panel is lit. */
export const isLitAt = (seconds: number): boolean => seconds % 0.6 < 0.42;

/** Where a game is that is behind a door, in as many words as `wide` dots have room for; null for one behind none. */
export function whereabouts(
  { font, outers }: Kit,
  wide: number,
): string | null {
  const name = outers.at(-1)?.name;
  if (name === undefined) return null;
  const ways = [`INSIDE THE ${name}`, `IN THE ${name}`, name];
  return ways.find((way) => font.widthOf(way) <= wide) ?? 'INSIDE';
}

/** A heading over a page the way the machine's maker likes them, and how far down the page goes on. */
export function headOf(
  kit: Kit,
  text: string,
): { foot: number; draw: (canvas: Canvas) => void } {
  const { chip, font, rolls } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const scale = isFine && font.widthOf(text, 2) < wide - 24 ? 2 : 1;
  const y = isFine ? 9 : 1;
  const deep = font.leading * scale;
  const isBanded = rolls.happens('page/band', 0.5);
  return {
    foot: y + deep + (isFine ? 6 : 0),
    draw: (canvas) => {
      const band = { x: 0, y: y - 4, wide, tall: deep + 4 };
      if (isBanded) fill(canvas, band, INK.panel);
      const set = { ink: INK.accent, align: 'middle', times: scale } as const;
      font.write(canvas, text, { x: wide / 2, y }, { ...set, shadow: INK.box });
    },
  };
}
