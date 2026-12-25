import type { Control, KindId, Shown } from '@/arcade/entities/game';

import {
  type Box,
  type Canvas,
  fill,
  frame,
  lay,
  type Spot,
} from '../../canvas';
import { INK } from '../../colour';
import type { Kit } from '../../kit';
import { drawSign } from '../../signs';
import { drawHead } from './page';

type Way = readonly [number, number];

const ALL: readonly Way[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const SIDEWAYS: readonly Way[] = [
  [1, 0],
  [-1, 0],
];
const TURNING: readonly Way[] = [...SIDEWAYS, [0, -1]];

/** The ways a stick means something, which a card shows it pushed. */
const WAYS_OF: Record<Control, readonly Way[]> = {
  walk: ALL,
  glide: ALL,
  float: ALL,
  skid: ALL,
  ship: TURNING,
  run: TURNING,
  flap: TURNING,
  rail: SIDEWAYS,
  rim: ALL,
  swing: SIDEWAYS,
  turret: SIDEWAYS,
  tilt: ALL,
  hand: ALL,
};

/** Draws one of a kind, `side` dots tall: walls and floors as a square of them. */
function drawKind(
  canvas: Canvas,
  kit: Kit,
  id: KindId,
  { x, y, wide, tall }: Box,
  seconds: number,
): void {
  const member = kit.cast[id];
  if (member === undefined) return;
  const { texture, thing } = member;
  const span = { wide: Math.round(wide), tall: Math.round(tall) };
  const step = Math.floor(seconds * 4) + id;
  const picture =
    texture === null
      ? kit.sheet.drawn(thing, { step, heading: 0 }, span)
      : kit.tiling({ texture, beside: 0, grain: id % 8, step: step % 4 }, span);
  // Where there are two hues of a kind, it is by turns of both.
  const row = kit.palette.rowOf(id, Math.floor(seconds * 1.5) % 2);
  lay(canvas, picture, { x, y }, { row });
}

/** Several of a kind, for every one of it. */
function drawCrowd(
  canvas: Canvas,
  kit: Kit,
  id: KindId,
  box: Box,
  seconds: number,
): void {
  const { x, y, wide, tall } = box;
  const share = 0.56;
  for (const [n, [dx, dy]] of (
    [
      [0, 0],
      [1, 0],
      [0.5, 0.5],
      [0, 1],
      [1, 1],
    ] as const
  ).entries()) {
    const part = {
      x: x + dx * wide * (1 - share),
      y: y + dy * tall * (1 - share),
      wide: wide * share,
      tall: tall * share,
    };
    drawKind(canvas, kit, id, part, seconds + n * 0.25);
  }
}

/** A line's pictures, `every` one of a kind being one picture of several. */
const picturesIn = (
  shows: readonly Shown[],
): Array<{ shown: Shown; isCrowd: boolean }> =>
  shows.flatMap((shown, n) => {
    const [before, after] = [shows[n - 1], shows[n + 1]];
    const isEvery =
      'sign' in shown &&
      shown.sign === 'all' &&
      after !== undefined &&
      'kind' in after;
    if (isEvery) return [];
    const isCrowd =
      'kind' in shown &&
      before !== undefined &&
      'sign' in before &&
      before.sign === 'all';
    return [{ shown, isCrowd }];
  });

type Row = { pictures: ReturnType<typeof picturesIn>; says: string };

type DrawRebusSize = { wide: number; tall: number; gap: number };

/** The rebus of one line, begun at the side its script begins at. */
function drawRebus(
  canvas: Canvas,
  kit: Kit,
  { pictures }: Row,
  at: Spot,
  size: DrawRebusSize,
  seconds: number,
): void {
  const { design, isBack, isWire } = kit;
  const { wide, tall, gap } = size;
  const drawn = { ways: WAYS_OF[design.control], isBack, isWire };
  const order = isBack ? pictures.toReversed() : pictures;
  for (const [n, { shown, isCrowd }] of order.entries()) {
    const box = { x: Math.round(at.x + n * (wide + gap)), y: at.y, wide, tall };
    if ('sign' in shown) drawSign(canvas, shown.sign, box, seconds, drawn);
    else if (isCrowd) drawCrowd(canvas, kit, shown.kind, box, seconds);
    else drawKind(canvas, kit, shown.kind, box, seconds);
  }
}

/**
 * How it is played, told in pictures: a line of them for each thing to know,
 * so that whoever reads no word of it can play.
 */
export function drawCard(
  canvas: Canvas,
  kit: Kit,
  kin: string,
  seconds: number,
): void {
  const { font, words, rolls, isBack, say } = kit;
  const { wide, tall } = canvas;
  const isFine = tall >= 240;
  const top = drawHead(
    canvas,
    kit,
    kit.phrase('page/head', ['HOW TO PLAY', 'INSTRUCTIONS', 'MISSION']),
  );
  const foot = tall - (isFine ? font.leading + 3 : 0);
  const edge = isFine ? Math.round(wide / 26) : 2;
  const rows = words.card.map(
    (line): Row => ({
      pictures: picturesIn(line.shows),
      says: say(line.says),
    }),
  );
  const deep = Math.floor((foot - top) / Math.max(1, rows.length));
  const longest = Math.max(1, ...rows.map(({ pictures }) => pictures.length));
  // As wide as tall to the eye, whatever a dot's shape is.
  const stretch = (wide * 3) / (tall * 4);
  const isUnder = isFine && deep >= 24 + font.leading;
  const isBoxed = isFine && rolls.happens('page/boxed', 0.4);
  const spare = isBoxed ? 5 : 0;
  const room = isUnder ? deep - font.leading - 4 - spare : deep - 3 - spare;
  const gap = isFine ? 5 : 2;
  const side = Math.floor(
    Math.max(
      7,
      Math.min(
        room,
        isFine ? 28 : 14,
        (wide - edge * 2) / longest / stretch - gap,
      ),
    ),
  );
  const size = {
    wide: Math.max(4, Math.round(side * stretch)),
    tall: side,
    gap,
  };
  const isMiddle = isUnder && rolls.happens('page/middle', 0.4);
  for (const [n, row] of rows.entries()) {
    const long = row.pictures.length * (size.wide + gap) - gap;
    const y = Math.round(top + n * deep);
    if (isBoxed) {
      const box = {
        x: edge - 5,
        y: y - 2,
        wide: wide - edge * 2 + 10,
        tall: deep - 2,
      };
      if (n % 2 === 0) fill(canvas, box, INK.panel);
      frame(canvas, box, INK.dim);
    }
    const x = isMiddle ? (wide - long) / 2 : isBack ? wide - edge - long : edge;
    drawRebus(canvas, kit, row, { x, y: y + 1 }, size, seconds);
    const set = { ink: INK.dim } as const;
    if (isUnder) {
      const said = font.wrapped(row.says, wide - edge * 2)[0] ?? '';
      const align = isMiddle ? 'middle' : isBack ? 'right' : 'left';
      const from = { left: edge, middle: wide / 2, right: wide - edge }[align];
      font.write(canvas, said, { x: from, y: y + side + 4 }, { ...set, align });
      continue;
    }
    const beside = wide - edge * 2 - long - gap * 2;
    if (beside < font.pitch * 6) continue;
    const lines = font
      .wrapped(row.says, beside)
      .slice(0, Math.max(1, Math.floor(deep / font.leading)));
    const from = y + 1 + Math.max(0, (side - lines.length * font.leading) >> 1);
    for (const [nth, line] of lines.entries()) {
      font.write(
        canvas,
        line,
        {
          x: isBack ? wide - edge - long - gap * 2 : edge + long + gap * 2,
          y: from + nth * font.leading + 1,
        },
        { ...set, align: isBack ? 'right' : 'left' },
      );
    }
  }
  if (!isFine) return;
  font.write(
    canvas,
    font.wrapped(say(kin), wide - 8)[0] ?? '',
    { x: wide / 2, y: tall - font.leading },
    { ink: INK.other, align: 'middle' },
  );
}
