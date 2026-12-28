import type { Palette } from '../../canvas';
import { DOORWAY_DRAWN, LIT_THROUGH_DOOR } from '../model/lit';
import type { Drawn } from '../model/shown';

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

/**
 * A wall along the square at `(left, top)`, blank or with a doorway in it: a door
 * only seen, one opened, or a portal found by opening it. Where light goes
 * through the door, the wall lets it show.
 */
export function side(
  context: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  isEast: boolean,
  kind: Drawn,
  isThrough: boolean,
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
    stroke(-past, 1 + past, palette.wall);
    return;
  }
  const { from, to } = DOORWAY_DRAWN;
  stroke(-past, isThrough ? LIT_THROUGH_DOOR.from : from, palette.wall);
  stroke(to, 1 + past, palette.wall);
  if (isThrough) {
    context.globalAlpha = WALL_PASSED;
    stroke(LIT_THROUGH_DOOR.from, from, palette.wall);
    context.globalAlpha = 1;
  }
  stroke(from, to, DOORWAY_COLOURS[kind](palette));
}
