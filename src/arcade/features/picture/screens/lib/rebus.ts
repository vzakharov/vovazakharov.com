import {
  type Control,
  FOUR_WAYS,
  type KindId,
  type Shown,
} from '@/arcade/entities/game';

import { type Box, type Canvas, lay, type Span, type Spot } from '../../canvas';
import type { Kit } from '../../kit';
import { drawSign } from '../../signs';

type Way = readonly [number, number];

const SIDEWAYS: readonly Way[] = [
  [1, 0],
  [-1, 0],
];
const TURNING: readonly Way[] = [...SIDEWAYS, [0, -1]];

/** The ways a stick means something, which a card shows it pushed. */
const WAYS_OF: Record<Control, readonly Way[]> = {
  walk: FOUR_WAYS,
  glide: FOUR_WAYS,
  float: FOUR_WAYS,
  skid: FOUR_WAYS,
  ship: TURNING,
  car: FOUR_WAYS,
  run: TURNING,
  flap: TURNING,
  rail: SIDEWAYS,
  rim: FOUR_WAYS,
  swing: SIDEWAYS,
  turret: SIDEWAYS,
  tilt: FOUR_WAYS,
  hand: FOUR_WAYS,
  drop: FOUR_WAYS,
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
      ? kit.sheet.drawn(thing, { strides: step, faces: 0 }, span)
      : kit.tiling(
          { texture, beside: 0, variant: id % 8, pictured: step % 4 },
          span,
        );
  // Where there are two hues of a kind, it is by turns of both.
  const row = kit.palette.rowOf(id, Math.floor(seconds * 1.5) % 2);
  lay(canvas, picture, { x, y }, { inkRow: row });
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

/** A card line's pictures, all of a kind being one picture of several. */
export const picturesIn = (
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

/** How large each picture of a rebus is, and how far apart. */
export type Pitch = Span & { between: number };

/** The rebus of one line. */
export function drawRebus(
  canvas: Canvas,
  kit: Kit,
  pictures: ReturnType<typeof picturesIn>,
  { x, y }: Spot,
  size: Pitch,
  seconds: number,
): void {
  const { design, isWire } = kit;
  const { wide, tall, between } = size;
  const drawn = { ways: WAYS_OF[design.control], isWire };
  for (const [n, { shown, isCrowd }] of pictures.entries()) {
    const box = { x: Math.round(x + n * (wide + between)), y, wide, tall };
    if ('sign' in shown) drawSign(canvas, shown.sign, box, seconds, drawn);
    else if (isCrowd) drawCrowd(canvas, kit, shown.kind, box, seconds);
    else drawKind(canvas, kit, shown.kind, box, seconds);
  }
}
