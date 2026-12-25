import type { KindId } from '@/arcade/entities/game';

import { type Canvas, fill, frame, lay, type Spot } from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';

/** Draws one of a kind at the size a card shows it, walls and floors as a square of them. */
function drawKind(
  canvas: Canvas,
  kit: Kit,
  id: KindId,
  { x, y }: Spot,
  side: number,
  seconds: number,
): void {
  const member = kit.cast[id];
  if (member === undefined) return;
  const { wide, tall } = canvas;
  const span = { wide: Math.round((side * wide * 3) / (tall * 4)), tall: side };
  const step = Math.floor(seconds * 4) + id;
  const picture =
    member.texture === null
      ? kit.sheet.drawn(member.thing, { step, heading: 0 }, span)
      : kit.tiling(
          { texture: member.texture, beside: 0, grain: id % 8, step: step % 4 },
          span,
        );
  lay(canvas, picture, { x, y }, { row: kit.palette.rowOf(id) });
}

const HEADS = ['HOW TO PLAY', 'INSTRUCTIONS', 'MISSION', 'READ THIS'] as const;

/** A heading over a page, as the machine's maker likes them; answers where the page goes on. */
function drawHead(canvas: Canvas, kit: Kit, text: string): number {
  const { font, rolls } = kit;
  const { wide, tall } = canvas;
  const isLarge = tall >= 240 && font.widthOf(text, 2) < wide - 24;
  const scale = isLarge ? 2 : 1;
  const y = tall >= 240 ? 10 : 2;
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
  return y + deep + (tall >= 240 ? 6 : 1);
}

/** What it is all about, and how it is played, each line with what it speaks of drawn beside it. */
export function drawCard(
  canvas: Canvas,
  kit: Kit,
  kin: string,
  seconds: number,
): void {
  const { font, words, rolls } = kit;
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  let y = drawHead(canvas, kit, rolls.among('page/head', HEADS));
  const edge = isFine ? (wide === 320 ? 14 : 6) : 3;
  const foot = tall - font.leading - (isFine ? 6 : 0);

  const rows = words.card.map(({ kinds, says }) => {
    const side = isFine ? 16 : 8;
    const across = Math.round((side * wide * 3) / (tall * 4)) + 3;
    const shown = kinds.slice(0, 3);
    const room = wide - edge * 2 - Math.max(shown.length, 1) * across - 3;
    const lines = font.wrapped(says.toUpperCase(), room);
    const deep = Math.max(
      shown.length > 0 ? side + 3 : 0,
      lines.length * font.leading,
    );
    return { shown, lines, side, across, deep };
  });
  const cardDeep = rows.reduce((sum, { deep }) => sum + deep, 0);
  const story = words.story.flatMap((line) =>
    font.wrapped(line.toUpperCase(), wide - edge * 2),
  );
  const storyDeep = story.length * font.leading;
  const isRoomy = y + cardDeep + storyDeep + 6 < foot;
  if (isRoomy) {
    for (const line of story) {
      font.write(
        canvas,
        line,
        { x: wide / 2, y },
        { ink: INK.dim, align: 'middle' },
      );
      y += font.leading;
    }
    y += 6;
  }
  const spare = foot - y - cardDeep;
  const gap = Math.max(0, Math.min(8, spare / Math.max(1, rows.length)));
  for (const [n, { shown, lines, side, across, deep }] of rows.entries()) {
    if (y + deep > foot + 4) break;
    for (const [nth, id] of shown.entries()) {
      const middle = y + Math.max(0, (deep - side) >> 1);
      drawKind(
        canvas,
        kit,
        id,
        { x: edge + nth * across, y: middle },
        side,
        seconds,
      );
    }
    const x = edge + Math.max(shown.length, 1) * across + 3;
    const top = y + Math.max(0, (deep - lines.length * font.leading) >> 1) + 2;
    for (const [nth, line] of lines.entries()) {
      font.write(
        canvas,
        line,
        { x, y: top + nth * font.leading },
        { ink: n === 0 ? INK.white : INK.text },
      );
    }
    y += deep + gap;
  }
  const said = font.wrapped(kin.toUpperCase(), wide - 8)[0] ?? '';
  font.write(
    canvas,
    said,
    { x: wide / 2, y: tall - font.leading },
    { ink: INK.dim, align: 'middle' },
  );
}

const RANKS = [
  '1ST',
  '2ND',
  '3RD',
  '4TH',
  '5TH',
  '6TH',
  '7TH',
  '8TH',
  '9TH',
  '10TH',
];

/** The table of the best. */
export function drawScores(
  canvas: Canvas,
  kit: Kit,
  scores: ReadonlyArray<{ who: string; score: number }>,
  seconds: number,
): void {
  const { font, rolls, palette, cast } = kit;
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  const top =
    drawHead(
      canvas,
      kit,
      rolls.among('page/best', [
        'HIGH SCORES',
        'BEST PLAYERS',
        'HALL OF FAME',
        'TOP TEN',
      ]),
    ) + (isFine ? 6 : 0);
  const shown = scores.slice(0, 10);
  const line = Math.min(
    font.leading * 2,
    Math.floor((tall - top - 6) / Math.max(1, shown.length)),
  );
  const [left, right] = isFine ? [wide * 0.16, wide * 0.84] : [4, wide - 4];
  const lit = Math.floor(seconds * 6) % Math.max(1, shown.length);
  for (const [n, { who, score }] of shown.entries()) {
    const y = top + n * line;
    if (y + font.leading > tall) break;
    const member = cast[n % cast.length];
    const row = member === undefined ? 1 : palette.rowOf(member.id);
    const ink = n === lit ? INK.white : row * 8 + 1;
    font.write(canvas, RANKS[n] ?? '', { x: left, y }, { ink });
    font.write(
      canvas,
      who.toUpperCase().slice(0, 8),
      { x: wide * 0.42, y },
      { ink },
    );
    font.write(canvas, String(score), { x: right, y }, { ink, align: 'right' });
  }
  if (rolls.happens('page/frame', 0.5) && isFine) {
    const box = {
      x: left - 10,
      y: top - 6,
      wide: right - left + 20,
      tall: shown.length * line + 8,
    };
    frame(canvas, box, INK.dim);
  }
}
