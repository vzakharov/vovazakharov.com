import type { Cell, InRoom } from '@/cube/entities/world';

import { centredOn, framing, type Size, type View, zoomed } from './view';

/** What the whole floor's own controls ask of its view. */
export const STEERS = ['out', 'in', 'fit', 'centre'] as const;
export type Steer = (typeof STEERS)[number];

/** How many times wider a room grows with one step in. */
const ZOOM_STEP = 1.5;

/** The whole floor's view, and whether it keeps the eye in its middle. */
export type Steered = { view: View; follows: boolean };

/**
 * The whole floor's view this frame, on a canvas of `size`, from `was`, null
 * at opening, where `side` pixels a room is taken, and the eye at `eye`:
 * `fit` frames `rooms` and lets the eye go, `centre` takes it back, and a
 * zoom keeps the middle where it is, so a view following the eye goes on
 * following it.
 */
export function steered(
  was: Steered | null,
  how: Steer | null,
  eye: Cell & InRoom,
  rooms: Iterable<Cell>,
  size: Size,
  side: number,
): Steered {
  const framed = how === 'fit' ? framing(rooms, size) : null;
  if (framed !== null) return { view: framed, follows: false };
  const follows = was === null || was.follows || how === 'centre';
  const view = follows ? centredOn(eye, eye, was?.view.side ?? side) : was.view;
  if (how !== 'in' && how !== 'out') return { view, follows };
  const by = how === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP;
  return {
    view: zoomed(view, by, size, size.width / 2, size.height / 2),
    follows,
  };
}
