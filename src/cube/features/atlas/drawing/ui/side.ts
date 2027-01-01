import type { Square } from '@/scene/shared/lib/plane';

import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { slantLine } from '@/cube/entities/world';

import type { Palette } from '../../canvas';
import { DOORWAY_DRAWN, LIT_THROUGH_DOOR } from '../model/lit';
import type { CutCorner } from '../model/lit-shape';
import type { MapStyle } from '../model/map-style';
import type { Drawn, Halves } from '../model/shown';

/** The colour a doorway takes, by what is known of its door. */
const DOORWAY_COLOURS: Record<
  Exclude<Drawn, 'wall'>,
  (palette: Palette) => string
> = {
  door: ({ doorSeen }) => doorSeen,
  opened: ({ door }) => door,
  portal: ({ portal }) => portal,
};

/** A wall's two ends along the square of the room west or north of it. */
const EAST_ENDS = [1, 0, 1, 1] as const;
const SOUTH_ENDS = [0, 1, 1, 1] as const;

/** How much of a wall shows across the way through its door. */
const WALL_PASSED = 0.2;

/** The stretch of a wall its doorway takes, from the wall's north or west end, and where the wall starts to be pale before it. */
type Doorway = Record<'pale' | 'from' | 'to', number>;

const PASSED = { ...DOORWAY_DRAWN, pale: LIT_THROUGH_DOOR.from };
const UNPASSED = { ...DOORWAY_DRAWN, pale: DOORWAY_DRAWN.from };
const WHERE_CUT = { ...DOORWAY_CUT, pale: DOORWAY_CUT.from };

/** Where each style has a doorway, by whether light goes on through it: `paths` moves it to where that light goes, `rooms` has it where the cube cuts it. */
export const DOORWAY_AS: Record<MapStyle, (isThrough: boolean) => Doorway> = {
  paths: (isThrough) => (isThrough ? PASSED : UNPASSED),
  rooms: () => WHERE_CUT,
};

/** The slanted wall across a corner of a square, its ends rounded into the walls it joins. */
export function slant(
  context: CanvasRenderingContext2D,
  { at: { left, top, side: size }, corner }: CutCorner,
  { wall }: Palette,
): void {
  const [from, to] = slantLine(corner);
  context.lineCap = 'round';
  context.strokeStyle = wall;
  context.beginPath();
  context.moveTo(left + from.u * size, top + from.v * size);
  context.lineTo(left + to.u * size, top + to.v * size);
  context.stroke();
  context.lineCap = 'butt';
}

/**
 * A wall along the square at `(left, top)`, blank, whichever of its `halves` are
 * there, or with a doorway in it: a door only seen, one opened, or a portal
 * found by opening it.
 */
export function side(
  context: CanvasRenderingContext2D,
  { left, top, side: size }: Square,
  isEast: boolean,
  kind: Drawn,
  [isNear, isFar]: Halves,
  doorway: Doorway,
  palette: Palette,
): void {
  const [u0, v0, u1, v1] = isEast ? EAST_ENDS : SOUTH_ENDS;
  const point = (t: number): [number, number] => [
    left + (u0 + (u1 - u0) * t) * size,
    top + (v0 + (v1 - v0) * t) * size,
  ];
  const stroke = (from: number, to: number, colour: string) => {
    context.strokeStyle = colour;
    context.beginPath();
    context.moveTo(...point(from));
    context.lineTo(...point(to));
    context.stroke();
  };
  // Half a line's width past each end, or the corner where two walls meet has a notch.
  const past = context.lineWidth / 2 / size;
  if (kind === 'wall') {
    if (isNear || isFar)
      stroke(isNear ? -past : 1 / 2, isFar ? 1 + past : 1 / 2, palette.wall);
    return;
  }
  const { pale, from: near, to: far } = doorway;
  stroke(-past, pale, palette.wall);
  stroke(far, 1 + past, palette.wall);
  if (pale < near) {
    context.globalAlpha = WALL_PASSED;
    stroke(pale, near, palette.wall);
    context.globalAlpha = 1;
  }
  stroke(near, far, DOORWAY_COLOURS[kind](palette));
}
