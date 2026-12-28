import type { Row } from '@/arcade/shared/scores';

import { type Canvas, fill, frame } from '../../canvas';
import { INK, WRITTEN } from '../../colour';
import { CHIPS } from '../../hardware';
import type { Kit } from '../../kit';
import type { Listing } from '../../scene';
import { headOf, isLitAt } from './page';

/** Seconds each page of a table is up, where a glass has no room for all of it at once. */
export const TABLE_TURNS = 2;

/** Says between `top` and the foot of the glass that nobody has a score yet. */
function drawNobody(canvas: Canvas, kit: Kit, top: number): void {
  const { chip, font } = kit;
  const { wide, tall } = CHIPS[chip];
  const says = kit.phrase('page/nobody', [
    'NOBODY YET',
    'NOBODY SO FAR',
    'NO SCORES YET',
  ]);
  const times = tall >= 240 && font.widthOf(says, 2) <= wide - 24 ? 2 : 1;
  const lines = font.wrapped(says, Math.floor((wide - 6) / times));
  const leading = font.leading * times;
  let y = top + ((tall - top - leading * lines.length) >> 1);
  for (const line of lines) {
    const at = { x: wide / 2, y };
    font.write(canvas, line, at, { ink: INK.text, align: 'middle', times });
    y += leading;
  }
}

/** How a table is set in the letters of `kit`, `wide` dots across: a score goes below its name where both have no room side by side. */
function settingOf({ font }: Kit, scores: readonly Row[], wide: number) {
  const widest = (texts: readonly string[]): number =>
    Math.max(...texts.map((text) => font.widthOf(text)));
  const gap = font.perLetter;
  const rank = font.widthOf(String(scores.length)) + gap;
  const name = widest(scores.map(({ who }) => who)) + gap;
  const worth = widest(scores.map(({ score }) => String(score)));
  const spare = wide - rank - name - worth;
  const below = spare < 0 ? font.tall + 1 : 0;
  return {
    /** How far in a name begins. */
    middle: rank + Math.max(0, Math.min(spare, wide * 0.26 - rank)),
    /** How far below its name a score is. */
    below,
    /** How many dots down a row takes at least. */
    least: font.leading + below,
  };
}

/**
 * The table of the best: a light runs down it, or blinks on its `own` row, with
 * a line under it for a glass of one colour. Where it takes several pages they
 * come by turns, or the one with that row stays.
 */
export function drawScores(
  canvas: Canvas,
  kit: Kit,
  { scores, own = -1 }: Listing,
  seconds: number,
): void {
  const { chip, font, rolls } = kit;
  const { wide, tall } = CHIPS[chip];
  const isFine = tall >= 240;
  const heading = kit.phrase('page/best', [
    'HIGH SCORES',
    'BEST PLAYERS',
    'HALL OF FAME',
    'TOP SCORES',
  ]);
  const head = headOf(kit, heading);
  head.draw(canvas);
  const top = head.foot + (isFine ? 6 : 2);
  if (scores.length === 0) {
    drawNobody(canvas, kit, top);
    return;
  }

  const edge = isFine ? wide * 0.16 : 3;
  const end = wide - edge;
  const { middle, below, least } = settingOf(kit, scores, end - edge);
  const perPage = Math.max(1, Math.floor((tall - top) / least));
  const turns = Math.floor(seconds / TABLE_TURNS) * perPage;
  const first =
    own < 0
      ? turns % (Math.ceil(scores.length / perPage) * perPage)
      : own - (own % perPage);
  const shown = scores.slice(first, first + perPage);
  const line = Math.max(
    least,
    Math.min(
      below + font.leading * 2,
      Math.floor((tall - top - 6) / Math.min(perPage, scores.length)),
    ),
  );
  const isLit = isLitAt(seconds);
  const running = first + (Math.floor(seconds * 6) % shown.length);
  const lit = own < 0 ? running : isLit ? own : null;
  for (const [nth, { who, score }] of shown.entries()) {
    const n = first + nth;
    const y = top + nth * line;
    const ink = n === lit ? INK.text : (WRITTEN[1 + (n % 3)] ?? INK.dim);
    font.write(canvas, String(n + 1), { x: edge, y }, { ink });
    font.write(canvas, who, { x: edge + middle, y }, { ink });
    const under = y + below;
    font.write(
      canvas,
      String(score),
      { x: end, y: under },
      { ink, align: 'right' },
    );
    if (n !== own || !isLit) continue;
    const foot = under + font.tall + 1;
    fill(canvas, { x: edge, y: foot, wide: end - edge, tall: 1 }, ink);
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
