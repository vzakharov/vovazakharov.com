import type { WithWide } from '@/kernel/shared/typings';

import type { Canvas, Span, Spot } from '../../canvas';
import { INK } from '../../colour';
import { acrossFor } from '../../hardware';
import type { Kit } from '../../kit';
import { drawMember } from './member';

/** How a thing stands to be told by a small picture of it. */
export const STANDING = { strides: 0, faces: 24 };

/** What a game is inside of, the outermost first, each as a picture as large as `icon` with a sign that one goes on from there. */
export function trailOf(
  kit: Kit,
  icon: Span,
): WithWide & { draw: (canvas: Canvas, at: Spot) => void } {
  const { font, outers } = kit;
  const step = icon.wide + font.perLetter + 1;
  return {
    wide: outers.length * step,
    draw: (canvas, { x, y }) => {
      for (const [n, outer] of outers.entries()) {
        const left = x + n * step;
        drawMember(canvas, kit, outer, { x: left, y, ...icon }, STANDING);
        const sign = { x: left + icon.wide + 1, y: y + 1 };
        font.write(canvas, '>', sign, { ink: INK.dim });
      }
    },
  };
}

/** How large a picture that stands in a line of a machine's letters is. */
export const iconOf = ({ font }: Kit, canvas: Span): Span => {
  const side = font.leading - 2;
  return { wide: Math.round(acrossFor(side, canvas)), tall: side };
};
