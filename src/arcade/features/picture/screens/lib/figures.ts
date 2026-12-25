import { type Standing, YOU } from '@/arcade/entities/game';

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

/** How a machine shows how much there is of something. */
const GAUGES = ['solid', 'cells', 'line', 'notches'] as const;
type Gauge = (typeof GAUGES)[number];

/** Fills `box` from the left, or a tall one from its foot, by `share`. */
function gauge(
  canvas: Canvas,
  box: Box,
  share: number,
  ink: number,
  kind: Gauge,
): void {
  const { x, y, wide, tall } = box;
  const lit = Math.round((wide - 2) * Math.max(0, Math.min(1, share)));
  if (kind === 'line') {
    fill(canvas, { x, y: y + (tall >> 1), wide, tall: 1 }, INK.dim);
    fill(canvas, { x, y: y + 1, wide: lit, tall: tall - 2 }, ink);
    return;
  }
  if (kind === 'solid') {
    frame(canvas, box, INK.dim);
    fill(canvas, { x: x + 1, y: y + 1, wide: lit, tall: tall - 2 }, ink);
    return;
  }
  const step = kind === 'cells' ? 4 : 2;
  for (let at = 0; at + step - 1 <= wide; at += step) {
    const isLit = at < lit;
    if (!isLit && kind === 'notches') continue;
    fill(
      canvas,
      { x: x + at, y, wide: step - 1, tall },
      isLit ? ink : INK.panel,
    );
  }
}

type Figure = {
  /** How wide it is, given the most it may be. */
  wide: (room: number) => number;
  draw: (at: Spot, room: number) => void;
};

/** What a machine tells of how the game stands, each drawn wherever there is room for it. */
function figuresOf(
  canvas: Canvas,
  kit: Kit,
  { score, lives, round, progress, meter, time }: Standing,
): Record<
  'score' | 'lives' | 'round' | 'aim' | 'meter' | 'time',
  Figure | null
> {
  const { font, sheet, cast, palette, design, rolls } = kit;
  const kind = rolls.among('gauge', GAUGES);
  const line = font.leading;
  const icon = Math.max(3, line - 3);
  const iconOf = (id: number, at: Spot): void => {
    const member = cast[id];
    if (member === undefined) return;
    const picture = sheet.drawn(
      member.thing,
      { step: 0, heading: 24 },
      {
        wide: Math.round((icon * canvas.wide) / canvas.tall / 1.3334),
        tall: icon,
      },
    );
    lay(canvas, picture, at, { row: palette.rowOf(id) });
  };
  const written = (text: string, ink: number): Figure => ({
    wide: () => font.widthOf(text),
    draw: ({ x, y }) => {
      font.write(canvas, text, { x, y: y + 1 }, { ink });
    },
  });
  const gauged = (share: number, ink: number, id: number | null): Figure => {
    const before = id === null ? 0 : icon + 2;
    return {
      wide: (room) => Math.min(room, before + canvas.wide / 5),
      draw: ({ x, y }, room) => {
        if (id !== null) iconOf(id, { x, y: y + 1 });
        const long = Math.min(room, before + canvas.wide / 5) - before;
        const box = { x: x + before, y: y + 2, wide: long, tall: icon - 2 };
        gauge(canvas, box, share, ink, kind);
      },
    };
  };
  const { aim } = design;
  const sought = 'of' in aim ? aim.of : null;
  const digits = String(score).padStart(rolls.among('digits', [4, 5, 6]), '0');
  const supply = cast.find((member) => member.kind.role === 'supply');
  const shown = Math.min(lives, 6);
  return {
    score: written(digits, INK.text),
    round: written(
      `${rolls.among('round', ['R', 'RD ', 'L'])}${String(round)}`,
      INK.other,
    ),
    lives: {
      wide: () => shown * (icon + 1),
      draw: ({ x, y }) => {
        for (let n = 0; n < shown; n += 1) {
          iconOf(YOU, { x: x + n * (icon + 1), y: y + 1 });
        }
      },
    },
    aim: gauged(progress, INK.accent, sought),
    meter:
      meter === null
        ? null
        : gauged(
            meter,
            meter < 0.25 ? INK.other : INK.text,
            supply?.id ?? null,
          ),
    time:
      time === null
        ? null
        : written(
            `T${String(Math.ceil(time * 99))}`,
            time < 0.2 ? INK.other : INK.dim,
          ),
  };
}

/** Tells how the game stands, on the strips the layout keeps for it. */
export function drawFigures(
  canvas: Canvas,
  kit: Kit,
  standing: Standing,
): void {
  const { rolls, font } = kit;
  const { arrangement, strips } = kit.layout;
  const figures = figuresOf(canvas, kit, standing);
  const isLined = rolls.happens('lined', 0.35);
  for (const strip of strips) {
    fill(canvas, strip, isLined ? INK.panel : INK.black);
  }
  const line = font.leading;
  const [first, last] = strips;
  if (first === undefined) return;
  /** Sets figures along a strip: from its left, its right, and in between. */
  const along = (
    strip: Box,
    sets: readonly [Array<Figure | null>, Array<Figure | null>],
  ): void => {
    let [from, to] = [strip.x + 3, strip.x + strip.wide - 3];
    const y = strip.y + Math.floor((strip.tall - line) / 2) + 1;
    for (const figure of sets[0]) {
      if (figure === null) continue;
      figure.draw({ x: from, y }, to - from);
      from += figure.wide(to - from) + 5;
    }
    for (const figure of sets[1]) {
      if (figure === null) continue;
      const room = to - from;
      if (room < 12) return;
      const wide = figure.wide(room);
      figure.draw({ x: to - wide, y }, room);
      to -= wide + 5;
    }
  };
  const { score, lives, round, aim, meter, time } = figures;
  if (arrangement === 'top') {
    along(first, [
      [score, lives],
      [round, time, meter, aim],
    ]);
    return;
  }
  if (arrangement === 'bars' && last !== undefined) {
    const isTurned = rolls.happens('turned', 0.5);
    const [above, below] = isTurned ? [last, first] : [first, last];
    along(above, [[score], [round, time]]);
    along(below, [[lives], [aim, meter]]);
    return;
  }
  const x = first.x + 3;
  let y = first.y + 6;
  const room = first.wide - 6;
  const lines = font.wrapped(kit.words.title.toUpperCase(), room).slice(0, 4);
  for (const text of lines) {
    font.write(canvas, text, { x, y }, { ink: INK.accent });
    y += line;
  }
  for (const [label, figure] of [
    ['SCORE', score],
    ['ROUND', round],
    ['TIME', time],
    ['DONE', aim],
    ['LEFT', meter],
    ['LIVES', lives],
  ] as const) {
    if (figure === null) continue;
    y += Math.round(line * 0.8);
    font.write(canvas, label, { x, y }, { ink: INK.dim });
    y += line;
    figure.draw({ x, y }, room);
    y += line;
  }
}

/** Words over the middle of the board, on a ground of their own. */
export function drawOver(
  canvas: Canvas,
  { font, layout: { field } }: Kit,
  text: string,
  seconds: number,
): void {
  const lines = font.wrapped(text.toUpperCase(), field.wide - 16);
  const wide = Math.max(...lines.map((line) => font.widthOf(line))) + 12;
  const tall = lines.length * font.leading + 8;
  const box = {
    x: field.x + ((field.wide - wide) >> 1),
    y: field.y + ((field.tall - tall) >> 1),
    wide,
    tall,
  };
  fill(canvas, box, INK.black);
  frame(canvas, box, Math.floor(seconds * 6) % 2 === 0 ? INK.accent : INK.text);
  for (const [n, line] of lines.entries()) {
    font.write(
      canvas,
      line,
      { x: field.x + field.wide / 2, y: box.y + 5 + n * font.leading },
      { ink: INK.white, align: 'middle' },
    );
  }
}
