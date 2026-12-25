import type { Row } from '@/arcade/shared/scores';

import { type Canvas, frame } from '../../canvas';
import { INK, WRITTEN } from '../../colour';
import type { Kit } from '../../kit';
import { headOf } from './page';

/** The table of the best. */
export function drawScores(
  canvas: Canvas,
  kit: Kit,
  scores: readonly Row[],
  seconds: number,
): void {
  const { font, rolls } = kit;
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  const heading = kit.phrase('page/best', [
    'HIGH SCORES',
    'BEST PLAYERS',
    'HALL OF FAME',
    'TOP TEN',
  ]);
  const head = headOf(kit, heading);
  head.draw(canvas);
  const top = head.foot + (isFine ? 6 : 0);
  const shown = scores.slice(0, 10);
  const line = Math.min(
    font.leading * 2,
    Math.floor((tall - top - 6) / Math.max(1, shown.length)),
  );
  const edge = isFine ? wide * 0.16 : 3;
  const end = wide - edge;
  const lit = Math.floor(seconds * 6) % Math.max(1, shown.length);
  for (const [n, { who, score }] of shown.entries()) {
    const y = top + n * line;
    if (y + font.leading > tall) break;
    const ink = n === lit ? INK.text : (WRITTEN[1 + (n % 3)] ?? INK.dim);
    const middle = edge + (end - edge) * 0.26;
    font.write(canvas, String(n + 1), { x: edge, y }, { ink });
    font.write(canvas, who.slice(0, 8), { x: middle, y }, { ink });
    font.write(canvas, String(score), { x: end, y }, { ink, align: 'right' });
  }
  if (rolls.happens('page/frame', 0.5) && isFine) {
    const box = {
      x: edge - 10,
      y: top - 6,
      wide: wide - edge * 2 + 20,
      tall: shown.length * line + 8,
    };
    frame(canvas, box, INK.dim);
  }
}
