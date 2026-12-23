import { pick } from '@/kernel/shared/lib/collections';
import type { Ranged } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  across,
  busyness,
  down,
  type Gate,
  isShut,
  kindAt,
  layerOf,
  type Race,
  ringAt,
  standing,
  waitedShare,
  waitsAt,
} from '../../rulebook';
import { circle, fill, glow, letter, stroke, thin } from './brush';
import type { Look } from './look';

const FULL_TURN = Math.PI * 2;

/** A dash and a gap, in pixels, which round caps turn into dots. */
const WAITED_DOTS = [0.5, 6];

/** Part of a ring, from its top on round, as shares of the whole. */
function arc(
  brush: CanvasRenderingContext2D,
  [x, y]: readonly [number, number],
  radius: number,
  start: number,
  end: number,
) {
  const top = -Math.PI / 2;
  brush.beginPath();
  brush.arc(x, y, radius, top + start * FULL_TURN, top + end * FULL_TURN);
}

/** A neuron: its ring, and a dot of the kind it sends, which you cover while you wait there. */
function paintNeuron(
  brush: CanvasRenderingContext2D,
  race: Race,
  { palette }: Look,
  column: number,
  i: number,
  at: readonly [number, number],
) {
  const { you, friend } = race;
  const ring = ringAt(race, column, i);
  const yours = waitsAt(you, column, i);
  const radius = yours ? 17 : 7 + 8 * busyness(race, column, i);
  circle(brush, ...at, radius);
  fill(brush, palette.inside);
  stroke(brush, thin(palette.wire, 0.32), 3.5);
  const justFired = ring.flash > 0.5;
  const level = justFired ? 1 : ring.fullness;
  if (level > 0.02) {
    arc(brush, at, radius, 0, level);
    stroke(brush, yours ? palette.you : palette.full, 3.5);
  }
  if (ring.lost > 0.03 && !justFired) {
    arc(brush, at, radius, level, Math.min(1, level + ring.lost));
    stroke(brush, palette.lost, 3.5);
  }
  // What waiting makes up for comes round the other way to meet the charge,
  // dotted because it is not charge.
  brush.setLineDash(WAITED_DOTS);
  for (const rider of [friend, you]) {
    if (!waitsAt(rider, column, i)) continue;
    arc(brush, at, radius, 1 - Math.min(1, waitedShare(rider)), 1);
    stroke(brush, palette[rider.who], 3.5);
  }
  brush.setLineDash([]);
  if (yours) return;
  const { core, rim } =
    kindAt(race, column, i) > 0 ? palette.white : palette.black;
  circle(brush, ...at, 4);
  fill(brush, core);
  if (rim !== null) stroke(brush, rim, 1.5);
  if (isShut(race, column, i)) strikeOut(brush, palette.danger, at, radius);
}

/** The no-entry stroke across a neuron no racer may come into. */
function strikeOut(
  brush: CanvasRenderingContext2D,
  ink: string,
  [x, y]: readonly [number, number],
  radius: number,
) {
  const reach = (radius + 4) * Math.SQRT1_2;
  circle(brush, x, y, radius);
  stroke(brush, ink, 2);
  brush.beginPath();
  brush.moveTo(x - reach, y + reach);
  brush.lineTo(x + reach, y - reach);
  stroke(brush, ink, 3);
}

function paintWord(
  brush: CanvasRenderingContext2D,
  { palette, wordFont, says }: Look,
  { word, strands }: Gate,
  [x, y]: readonly [number, number],
) {
  circle(brush, x, y, 8 + strands * 1.6);
  fill(brush, palette.inside);
  stroke(brush, palette.wordInk, 2);
  const text = word.trim();
  const named = { '.': says.fullStop, ',': says.comma }[text] ?? text;
  letter(brush, named, x, y - 26, {
    font: `italic 500 25px ${wordFont}`,
    letterInk: palette.wordInk,
    ...pick(palette, 'edge'),
  });
}

const isGate = (placed: Point): placed is Gate => 'word' in placed;

/** Pixels a layer's number fades over as it comes to an edge of the picture, so none is cut in half. */
const NUMBER_FADES = 30;

/** The number of the layer in `column`, under it. `left` is where the picture starts on the track. */
function paintNumber(
  brush: CanvasRenderingContext2D,
  { view }: Race,
  { palette, labelFont, numbersAt, says }: Look,
  column: number,
  left: number,
) {
  const number = `${says.layer} ${String(layerOf(column))}`;
  const at = column * view.layer;
  brush.font = `500 14px ${labelFont}`;
  brush.textAlign = 'center';
  const margin =
    Math.min(at - left, left + view.across - at) -
    brush.measureText(number).width / 2;
  if (margin <= 0) return;
  brush.fillStyle = thin(
    palette.labelInk,
    0.62 * Math.min(1, margin / NUMBER_FADES),
  );
  brush.fillText(number, at, view.fullHeight - numbersAt);
}

/** The neurons and the words in the picture, and each layer's number under it. */
export function paintColumns(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
  { from, to }: Ranged,
  left: number,
) {
  const { palette } = look;
  for (let column = from; column <= to; column += 1) {
    if (layerOf(column) > 0) paintNumber(brush, race, look, column, left);
    for (const [i, placed] of standing(race, column).entries()) {
      const at = [across(race, column, placed), down(race, placed)] as const;
      const { flash } = ringAt(race, column, i);
      if (flash > 0.05) glow(brush, ...at, 40, palette.flash, flash * 0.7);
      if (isGate(placed)) paintWord(brush, look, placed, at);
      else paintNeuron(brush, race, look, column, i, at);
    }
  }
}
