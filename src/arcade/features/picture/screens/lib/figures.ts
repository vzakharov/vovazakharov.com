import {
  bodiesSeen,
  type Design,
  type KindId,
  YOU,
} from '@/arcade/entities/game';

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
import { drawSign, type Sign } from '../../signs';
import type { Playing, Shown } from '../../views';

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

/** What an aim is about, as far as one picture tells it. */
function soughtBy({ aim, rules }: Design): KindId | null {
  if ('of' in aim) return aim.of;
  if (aim.want === 'joined') return aim.by;
  if (aim.want === 'apart') return aim.left;
  if (aim.want !== 'tally') return null;
  const counted = rules.find(({ does }) =>
    does.some((effect) => effect.do === 'tally'),
  );
  return counted?.b ?? null;
}

/** How many of a kind there are, bodies and tiles. */
function countIn({ world }: Playing, kind: KindId): number {
  let count = 0;
  for (const tile of world.tiles) count += Number(tile === kind);
  for (const body of bodiesSeen(world)) count += Number(body.kind === kind);
  return count;
}

const NAMES = ['score', 'lives', 'round', 'aim', 'meter', 'time'] as const;

/** What a machine tells of how the game stands, each with a small picture of what it is and drawn wherever there is room for it. */
function figuresOf(
  canvas: Canvas,
  kit: Kit,
  { scene, standing }: Shown,
): Record<(typeof NAMES)[number], Figure | null> {
  const { score, lives, round, progress, meter, time } = standing;
  const { font, sheet, cast, palette, design, rolls, tongue } = kit;
  const kind = rolls.among('gauge', GAUGES);
  const isFine = canvas.tall >= 240;
  const icon = {
    wide: Math.round(((font.leading - 2) * canvas.wide * 3) / canvas.tall / 4),
    tall: font.leading - 2,
  };
  const before = icon.wide + 2;
  const picture = (of: Sign | KindId, { x, y }: Spot): void => {
    if (typeof of === 'string') {
      const drawn = { ways: [], isBack: tongue.runs === 'left' };
      drawSign(canvas, of, { x, y, ...icon }, 0.3, drawn);
      return;
    }
    const member = cast[of];
    if (member === undefined) return;
    const { texture, thing } = member;
    const drawn =
      texture === null
        ? sheet.drawn(thing, { step: 0, heading: 24 }, icon)
        : kit.tiling({ texture, beside: 0, grain: 0, step: 0 }, icon);
    lay(canvas, drawn, { x, y }, { row: palette.rowOf(of) });
  };
  const written = (of: Sign | KindId, text: string, ink: number): Figure => {
    const isBare = !isFine && of === 'points';
    const from = isBare ? 0 : before;
    return {
      wide: () => from + font.widthOf(text),
      draw: ({ x, y }) => {
        if (!isBare) picture(of, { x, y });
        font.write(canvas, text, { x: x + from, y: y + 1 }, { ink });
      },
    };
  };
  const gauged = (of: Sign | KindId, share: number, ink: number): Figure => {
    const most = before + canvas.wide / 5;
    return {
      wide: (room) => Math.min(room, most),
      draw: ({ x, y }, room) => {
        picture(of, { x, y });
        const box = {
          x: x + before,
          y: y + 1,
          wide: Math.min(room, most) - before,
          tall: icon.tall - 2,
        };
        gauge(canvas, box, share, ink, kind);
      },
    };
  };
  const { aim } = design;
  const sought = soughtBy(design);
  const left =
    aim.want === 'tally'
      ? Math.round(aim.count * (1 - progress))
      : aim.want === 'none'
        ? countIn(scene, aim.of)
        : null;
  const aimed = sought ?? (aim.want === 'last' ? 'time' : 'round');
  const supply = cast.find((member) => member.kind.role === 'supply');
  const digits = String(score).padStart(rolls.among('digits', [4, 5, 6]), '0');
  const shown = Math.min(lives, isFine ? 6 : 3);
  return {
    score: written('points', digits, INK.text),
    round: written('round', String(round), INK.text),
    lives: {
      wide: () => shown * (icon.wide + 1),
      draw: ({ x, y }) => {
        for (let n = 0; n < shown; n += 1) {
          picture(YOU, { x: x + n * (icon.wide + 1), y });
        }
      },
    },
    aim:
      left !== null && rolls.happens('counted', 0.6)
        ? written(aimed, String(left), INK.accent)
        : gauged(aimed, progress, INK.accent),
    meter:
      meter === null
        ? null
        : gauged(
            supply?.id ?? 'button',
            meter,
            meter < 0.25 ? INK.other : INK.text,
          ),
    time:
      time === null || aim.want === 'last'
        ? null
        : written(
            'time',
            String(Math.ceil(time * 99)),
            time < 0.2 ? INK.other : INK.text,
          ),
  };
}

/** Tells how the game stands, on the strips the layout keeps for it. */
export function drawFigures(canvas: Canvas, kit: Kit, shown: Shown): void {
  const { rolls, font, tongue, words } = kit;
  const { arrangement, strips } = kit.layout;
  const isBack = tongue.runs === 'left';
  const figures = figuresOf(canvas, kit, shown);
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
    begun: Array<Figure | null>,
    ended: Array<Figure | null>,
  ): void => {
    const sets = isBack ? [ended, begun] : [begun, ended];
    let [from, to] = [strip.x + 3, strip.x + strip.wide - 3];
    const y = strip.y + Math.floor((strip.tall - line) / 2) + 1;
    for (const figure of sets[0] ?? []) {
      if (figure === null) continue;
      figure.draw({ x: from, y }, to - from);
      from += figure.wide(to - from) + 5;
    }
    for (const figure of sets[1] ?? []) {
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
    along(first, [score, lives], [round, time, meter, aim]);
    return;
  }
  if (arrangement === 'bars' && last !== undefined) {
    const isTurned = rolls.happens('turned', 0.5);
    const [above, below] = isTurned ? [last, first] : [first, last];
    along(above, [score], [round, time]);
    along(below, [lives], [aim, meter]);
    return;
  }
  const x = first.x + 3;
  let y = first.y + 6;
  const room = first.wide - 6;
  const start = isBack ? x + room : x;
  const align = isBack ? 'right' : 'left';
  const lines = font.wrapped(tongue.say(words.title), room).slice(0, 4);
  for (const text of lines) {
    font.write(canvas, text, { x: start, y }, { ink: INK.accent, align });
    y += line;
  }
  for (const name of NAMES) {
    const figure = figures[name];
    if (figure === null) continue;
    y += Math.round(line * 0.8);
    const label = tongue.say(name.toUpperCase());
    font.write(canvas, label, { x: start, y }, { ink: INK.dim, align });
    y += line;
    figure.draw({ x: isBack ? start - figure.wide(room) : x, y }, room);
    y += line;
  }
}

/** Words over the middle of the board, on a ground of their own. */
export function drawOver(
  canvas: Canvas,
  { font, tongue, layout: { field } }: Kit,
  english: string,
  seconds: number,
): void {
  const lines = font.wrapped(tongue.say(english), field.wide - 16);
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
