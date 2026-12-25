import { type Canvas, frame } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import { drawHead } from './page';

/** The table of the best. */
export function drawScores(
  canvas: Canvas,
  kit: Kit,
  scores: ReadonlyArray<{ who: string; score: number }>,
  seconds: number,
): void {
  const { font, rolls, palette, cast, tongue } = kit;
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  const isBack = tongue.runs === 'left';
  const top = drawHead(canvas, kit, 'HIGH SCORES') + (isFine ? 6 : 0);
  const shown = scores.slice(0, 10);
  const line = Math.min(
    font.leading * 2,
    Math.floor((tall - top - 6) / Math.max(1, shown.length)),
  );
  const edge = isFine ? wide * 0.16 : 3;
  const begin = isBack ? wide - edge : edge;
  const end = wide - begin;
  const [near, far] = isBack
    ? (['right', 'left'] as const)
    : (['left', 'right'] as const);
  const lit = Math.floor(seconds * 6) % Math.max(1, shown.length);
  for (const [n, { who, score }] of shown.entries()) {
    const y = top + n * line;
    if (y + font.leading > tall) break;
    const row = palette.rowOf(n % cast.length);
    const ink = n === lit ? INK.white : row * 8 + 1;
    const middle = begin + (end - begin) * 0.26;
    font.write(canvas, String(n + 1), { x: begin, y }, { ink, align: near });
    font.write(
      canvas,
      Array.from(tongue.say(who)).slice(0, 8).join(''),
      { x: middle, y },
      { ink, align: near },
    );
    font.write(canvas, String(score), { x: end, y }, { ink, align: far });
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
