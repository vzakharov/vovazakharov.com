import type { Vec3 } from '@/gpu/shared/view';

import type { CarriageAt, Jolted, Sway } from '@/cube/entities/world';

/** What is left of a carriage's jolts for somebody who has asked for less motion. */
export const CALMER = 0.25;

/** How far a head gives in to what pushes it, of all the way, and in how many seconds. */
const GIVES = { way: 0.35, within: 0.35 } as const;

/** What pushes one in a carriage, `turned` so far from the way its line goes, to their right: a share of their weight. */
export const pushedRight = (
  { push: [ahead, right] }: Sway,
  turned: number,
): number => right * Math.cos(turned) - ahead * Math.sin(turned);

/** Radians a head that leant `lean` leans to its right `dt` seconds on, pushed that way by `sideways`. */
export const leanAfter = (lean: number, sideways: number, dt: number): number =>
  lean +
  (GIVES.way * Math.atan(sideways) - lean) * (1 - Math.exp(-dt / GIVES.within));

/** How far a carriage `at` a place of its line throws those in it, `share` of it felt. */
export const joltBy = (
  { way: [east, south] }: CarriageAt,
  { thrown: [up, right] }: Sway,
  share: number,
): Jolted['jolt'] => {
  const jolt: Vec3 = [-south * right, up, east * right];
  return [share * jolt[0], share * jolt[1], share * jolt[2]];
};
