import type { Cell, InRoom } from '@/cube/entities/world';

import { centredOn, type Size, type View, zoomed } from './view';

/** What the whole floor's own controls ask of its view. */
export const STEERS = ['out', 'in', 'centre'] as const;
export type Steer = (typeof STEERS)[number];

/** How many times wider a room grows with one step in. */
const ZOOM_STEP = 1.5;

/** The whole floor's view, and whether it keeps the eye in its middle. */
export type Steered = { view: View; follows: boolean };

/**
 * The whole floor's view this frame, on a canvas of `size`, from `was`, null
 * at opening, where `side` pixels a room is taken, and the eye at `eye`:
 * `centre` switches between following the eye and staying where it is, and
 * a zoom keeps the middle where it is, so a view following the eye goes on
 * following it.
 */
export function steered(
  was: Steered | null,
  how: Steer | null,
  eye: Cell & InRoom,
  size: Size,
  side: number,
): Steered {
  const following = was === null || was.follows;
  const follows = how === 'centre' ? !following : following;
  const view =
    follows || was === null
      ? centredOn(eye, eye, was?.view.side ?? side)
      : was.view;
  if (how !== 'in' && how !== 'out') return { view, follows };
  const by = how === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP;
  return {
    view: zoomed(view, by, size, size.width / 2, size.height / 2),
    follows,
  };
}
