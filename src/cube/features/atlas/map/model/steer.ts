import type { Sized } from '@/kernel/shared/typings';

import type { Cell, InRoom } from '@/cube/entities/world';

import { centredOn, type MapView, zoomed } from './view';

/** What the whole floor's own controls ask of its view. */
export const STEERS = ['out', 'in', 'centre'] as const;
export type Steer = (typeof STEERS)[number];

/** How many times wider a room grows with one step in. */
const ZOOM_STEP = 1.5;

/** The whole floor's view, and whether it keeps the eye in its middle. */
export type Steered = { view: MapView; followsEye: boolean };

/**
 * The whole floor's view this frame, from `was`, null at opening, where a
 * room takes `side` pixels: `centre` switches between following the eye and
 * staying put, and a zoom keeps the middle, so a following view goes on
 * following.
 */
export function steered(
  was: Steered | null,
  how: Steer | null,
  eye: Cell & InRoom,
  size: Sized,
  side: number,
): Steered {
  const following = was === null || was.followsEye;
  const followsEye = how === 'centre' ? !following : following;
  const view =
    followsEye || was === null
      ? centredOn(eye, eye, was?.view.side ?? side)
      : was.view;
  if (how !== 'in' && how !== 'out') return { view, followsEye };
  const by = how === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP;
  return {
    view: zoomed(view, by, size, size.width / 2, size.height / 2),
    followsEye,
  };
}
