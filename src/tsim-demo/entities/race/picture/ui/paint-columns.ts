import type { Ranged } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  across,
  busyness,
  down,
  type Gate,
  kindAt,
  layerOf,
  type Race,
  ringAt,
  standing,
} from '../../rules';
import { circle, fill, glow, letter, stroke, thin } from './brush';
import type { Look } from './look';

const FULL_TURN = Math.PI * 2;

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
  const { you } = race;
  const ring = ringAt(race, column, i);
  const yours =
    you.waited > 0 && you.column + 1 === column && you.wire.target === i;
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
  if (yours) return;
  const { core, rim } =
    kindAt(race, column, i) > 0 ? palette.white : palette.black;
  circle(brush, ...at, 4);
  fill(brush, core);
  if (rim !== null) stroke(brush, rim, 1.5);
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
    edge: thin(palette.edge, 0.75),
  });
}

const isGate = (placed: Point): placed is Gate => 'word' in placed;

/** The neurons and the words in the picture, and each layer's number under it. */
export function paintColumns(
  brush: CanvasRenderingContext2D,
  race: Race,
  look: Look,
  { from, to }: Ranged,
) {
  const { palette, labelFont, numbersAt, says } = look;
  const { view } = race;
  for (let column = from; column <= to; column += 1) {
    const layer = layerOf(column);
    if (layer > 0) {
      brush.font = `500 14px ${labelFont}`;
      brush.textAlign = 'center';
      brush.fillStyle = thin(palette.labelInk, 0.62);
      brush.fillText(
        `${says.layer} ${String(layer)}`,
        column * view.layer,
        view.fullHeight - numbersAt,
      );
    }
    for (const [i, placed] of standing(race, column).entries()) {
      const at = [across(race, column, placed), down(race, placed)] as const;
      const { flash } = ringAt(race, column, i);
      if (flash > 0.05) glow(brush, ...at, 40, palette.flash, flash * 0.7);
      if (isGate(placed)) paintWord(brush, look, placed, at);
      else paintNeuron(brush, race, look, column, i, at);
    }
  }
}
