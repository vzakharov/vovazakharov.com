import { clamp01 } from '@/scene/shared/lib/ease';
import type { Scaling } from '@/scene/shared/lib/plane';

import { forward, type Lying, type Vec3 } from '@/cube/entities/world';

import type { Aside } from '../../drawing';

/** Somebody who talks: where their feet are in their room, which way they face and how large they are. */
export type Talker = Lying & Scaling;

/**
 * How high over its feet the crown of a body's head is, and what a page counts
 * as its head's width, in room sides.
 */
export const CROWN = 0.355;
export const HEAD_WIDE = 0.052;

/** The way the page of whoever faces `yaw` runs right, as read from in front of them. */
export const rightward = (yaw: number): Vec3 => forward(yaw - Math.PI / 2);

/** How far to the wall of its room it is from `from` along one axis, going `by` along it. */
const wallAlong = (from: number, by: number): number =>
  by === 0 ? Infinity : Math.max(0, ((by > 0 ? 1 : 0) - from) / by);

/** How far a bubble and its loudspeaker reach to the side of a head, and over how much less room they swing to the other, in room sides. */
const REACH = 2.04 * HEAD_WIDE;
const SWING = 0.02;

/**
 * To which side of `talker` their bubble hangs: to their right, but where a
 * wall stands too near for it and there is more room on their left. It passes
 * between the two over their head, a small step or turn moving it a little.
 */
export function asideOf({ at: [x, , z], yaw, scale }: Talker): Aside {
  const [rx, , rz] = rightward(yaw);
  const onLeft = Math.min(wallAlong(x, rx), wallAlong(z, rz));
  const onRight = Math.min(wallAlong(x, -rx), wallAlong(z, -rz));
  const swing = SWING * scale;
  const fits = clamp01(1 + (onRight - REACH * scale) / swing);
  const isFreer = clamp01(0.5 + (onRight - onLeft) / swing);
  return { toSide: 2 * Math.max(fits, isFreer) - 1 };
}
