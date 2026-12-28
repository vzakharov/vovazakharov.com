import type { Sized } from '@/kernel/shared/typings';

import type { InRoom, Room } from '@/cube/entities/world';

import {
  centredOn,
  type MapView,
  sideWithin,
  wholeFloor,
  zoomed,
} from '../../chart';

/** What the whole floor's own controls ask of its view. */
export const STEERS = ['whole', 'out', 'in', 'centre'] as const;
export type Steer = (typeof STEERS)[number];

/** The steers a map in the corner takes too. */
export type Zoom = Extract<Steer, 'in' | 'out'>;

/** How many times wider a room grows with one step in. */
const ZOOM_STEP = 1.5;

/** How many times wider a room grows with one `how`. */
const factorOf = (how: Zoom): number =>
  how === 'in' ? ZOOM_STEP : 1 / ZOOM_STEP;

/** The side a room takes one `how` on from `side`, on floor `n` in a canvas of `size`. */
export const zoomedSide = (
  side: number,
  how: Zoom,
  n: number,
  size: Sized,
): number => sideWithin(side * factorOf(how), n, size);

/**
 * The whole floor's view, whether it keeps the eye in its middle, and, while
 * it shows the floor whole, the one it showed before, which a second `whole`
 * goes back to.
 */
export type Steered = {
  view: MapView;
  followsEye: boolean;
  back: Steered | null;
};

/**
 * The whole floor's view this frame, from `was`, null at opening, where a
 * room takes `side` pixels: `centre` switches between following the eye and
 * staying put, a zoom keeps the middle, so a following view goes on
 * following, and `whole` shows the floor whole and back. A floor the eye
 * leaves for another opens afresh.
 */
export function steered(
  was: Steered | null,
  how: Steer | null,
  eye: Room & InRoom,
  size: Sized,
  side: number,
): Steered {
  const kept = was?.view.n === eye.n ? was : null;
  if (how === 'whole') {
    return kept !== null && kept.back !== null
      ? steered(kept.back, null, eye, size, side)
      : {
          view: wholeFloor(eye.n, size),
          followsEye: false,
          back: kept && { ...kept, back: null },
        };
  }
  const following = kept === null || kept.followsEye;
  const followsEye = how === 'centre' ? !following : following;
  const view =
    followsEye || kept === null
      ? centredOn(eye, eye, sideWithin(kept?.view.side ?? side, eye.n, size))
      : kept.view;
  // Only a step that changes nothing keeps the way back.
  const back = how === null ? (kept?.back ?? null) : null;
  if (how !== 'in' && how !== 'out') return { view, followsEye, back };
  return {
    view: zoomed(view, factorOf(how), size, size.width / 2, size.height / 2),
    followsEye,
    back,
  };
}
