import { LOOKED_OVER_BY, UP_BY } from './drawer';
import { rise } from './ease';

/**
 * A matchbox brought up before the eyes, turned label up and left shut: looked
 * at for `viewedFor` seconds, `broughtUp` of the way up, 0 to 1, and on its
 * way down again once it `isOver`. One that `isGuest` was none of the hands'
 * own, and goes away after it.
 */
export type Viewing = {
  viewedFor: number;
  broughtUp: number;
  isOver: boolean;
  isGuest: boolean;
};

/** Seconds the box takes down again. */
const DOWN_BY = 0.3;

/** A box starting to be looked at. */
export const viewed = (isGuest: boolean): Viewing => ({
  viewedFor: 0,
  broughtUp: 0,
  isOver: false,
  isGuest,
});

/**
 * `was`, a box looked at, `dt` seconds on, null once it is down again. It is
 * over with at once where the hands are `called` to anything else.
 */
export function viewingAfter(
  was: Viewing | null,
  dt: number,
  called: boolean,
): Viewing | null {
  if (was === null) return null;
  const viewedFor = was.isOver ? was.viewedFor : was.viewedFor + dt;
  const isOver = was.isOver || called || viewedFor >= LOOKED_OVER_BY;
  const broughtUp = isOver
    ? Math.max(0, was.broughtUp - dt / DOWN_BY)
    : Math.min(1, was.broughtUp + dt / UP_BY);
  if (isOver && broughtUp === 0) return null;
  return { ...was, viewedFor, isOver, broughtUp };
}

/** How far up before the eyes a box is, 0 to 1, by the `viewing` of it, if any. */
export const upToView = (viewing: Viewing | null): number =>
  viewing === null ? 0 : rise(viewing.broughtUp, 0, 1);
