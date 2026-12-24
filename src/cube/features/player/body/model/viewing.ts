import type { Holding } from '@/cube/entities/world';

import { type Cued, NO_CUES } from './cue';
import {
  drawerAt,
  drawerCues,
  type Helped,
  LOOKED_OVER_BY,
  UP_BY,
} from './drawer';
import { rise } from './ease';

/**
 * A matchbox brought up before the eyes, turned label up and slid open on what
 * it `holds`: looked at for `viewedFor` seconds, `broughtUp` of the way up, 0 to
 * 1, and on its way down again once it `isOver`. One that `isGuest` was none
 * of the hands' own, and goes away after it.
 */
export type Viewing = Holding & {
  viewedFor: number;
  broughtUp: number;
  isOver: boolean;
  isGuest: boolean;
};

/** Seconds the box takes down again, its drawer pushed in on the way. */
const DOWN_BY = 0.3;

/** A box starting to be looked at. */
export const viewed = (isGuest: boolean): Viewing => ({
  viewedFor: 0,
  broughtUp: 0,
  isOver: false,
  holds: 0,
  isGuest,
});

/**
 * `was`, a box looked at, `dt` seconds on, null once it is down again. It holds
 * as many as are `left` in it, and is over with at once where the hands are
 * `called` to anything else.
 */
export function viewingAfter(
  was: Viewing | null,
  dt: number,
  left: number | null,
  called: boolean,
): Cued & { viewing: Viewing | null } {
  if (was === null) return { viewing: null, cues: NO_CUES };
  const viewedFor = was.isOver ? was.viewedFor : was.viewedFor + dt;
  const isOver = was.isOver || called || viewedFor >= LOOKED_OVER_BY;
  const broughtUp = isOver
    ? Math.max(0, was.broughtUp - dt / DOWN_BY)
    : Math.min(1, was.broughtUp + dt / UP_BY);
  if (isOver && broughtUp === 0) return { viewing: null, cues: NO_CUES };
  return {
    viewing: { ...was, viewedFor, isOver, broughtUp, holds: left ?? was.holds },
    cues: drawerCues(was.viewedFor, viewedFor),
  };
}

/** How far up a box looked at is, and what the other hand does with its drawer. */
export function viewOver({ viewedFor, broughtUp }: Viewing): Helped & {
  up: number;
} {
  const { helping, drawn } = drawerAt(viewedFor);
  return {
    up: rise(broughtUp, 0, 1),
    helping: helping * broughtUp,
    drawn: drawn * broughtUp,
  };
}
