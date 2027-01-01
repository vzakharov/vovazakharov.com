import type { Placed } from '@/scene/shared/lib/plane';

import type { Heading, InRoom, WallMounted } from '@/cube/entities/world';

/** Where one stands, and the way one looks: 0 east, π/2 south. */
export type Standing = InRoom & Heading;

/** Where a thing is done, and `via` where one turns to it before sidling up. */
export type Spot = Placed<Standing> & { via: InRoom };
export type AtSpot = { spot: Spot };

/** The place so far `out` from whatever is mounted on a wall, and so far `aside`, to the right of whoever comes from there. */
export const outFromWall = (
  { at, facing }: WallMounted,
  out: number,
  aside = 0,
): InRoom => ({
  u: at.u + facing.u * out - facing.v * aside,
  v: at.v + facing.v * out + facing.u * aside,
});

/** `from` moved `off` towards the yaw `way`. */
export const movedBy = (
  { u, v }: InRoom,
  off: number,
  way: number,
): InRoom => ({
  u: u + off * Math.cos(way),
  v: v + off * Math.sin(way),
});

/** How far one place on a floor is from another, in room sides. */
export const gapBetween = (a: InRoom, b: InRoom): number =>
  Math.hypot(b.u - a.u, b.v - a.v);

/** The way whatever is mounted on a wall looks, as a yaw. */
export const facingYaw = ({ facing }: WallMounted): number =>
  Math.atan2(facing.v, facing.u);

type SpotByParams = { standsOff: number; sidles: number; veers: number };

/**
 * Before what is `mounted`, its middle as far from it as it `standsOff`, sidled
 * up to the last it `sidles`, and looking as many radians as it `veers` from the
 * way that faces: 0 has one's back to it, π one's face, and -π/2 one's left
 * side.
 */
export const spotBy = (
  mounted: WallMounted,
  { standsOff, sidles, veers }: SpotByParams,
): Spot => ({
  at: { ...outFromWall(mounted, standsOff), yaw: facingYaw(mounted) + veers },
  via: outFromWall(mounted, standsOff + sidles),
});
