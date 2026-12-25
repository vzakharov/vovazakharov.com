import { clamp01 } from '@/scene/shared/lib/ease';

import { rollsOf } from '@/arcade/shared/rolls';
import type { Slot } from '@/arcade/entities/game';

import {
  DEEPEST_FLOOR,
  type Room,
  roomNumber,
  type Setting,
} from '@/cube/entities/world';

import { isArcade } from './arcade-floor';

/** One machine in this many is the twin of another. */
const TWINS = 24;

/** The number of the cabinet `nth` of `room`, no two in the cube alike: how many rooms there are up to its own, and two digits of its own. */
function placeOf(room: Room, nth: number): string {
  const above = (4n ** BigInt(room.n - 1) - 1n) / 3n;
  return `${String(above + roomNumber(room))}${String(nth).padStart(2, '0')}`;
}

/**
 * The number a machine's dice go by: its place's, or, for a twin, the same as
 * the cabinet that stands where it does in the room across the floor's
 * diagonal.
 */
function numberAt({ n, x, y }: Room, nth: number): string {
  const [low, high] = x < y ? [x, y] : [y, x];
  const shared = placeOf({ n, x: low, y: high }, nth);
  return rollsOf(shared).happens('twin', 1 / TWINS)
    ? shared
    : placeOf({ n, x, y }, nth);
}

/** How much of a machine's strangeness is its own luck; the rest is how deep it stands. */
const LUCK = 0.35;

/** How many rooms on from where bodies arrive an arcade's machines are as strange as they are thrown. */
const NEAR_ARRIVAL = 12;

/** What is left of a machine's strangeness right where bodies arrive. */
const AT_ARRIVAL = 0.35;

/** The share of its strangeness a machine in `room` of an arcade keeps: less by the floor's first room, where bodies arrive. */
function keptIn({ x, y }: Room): number {
  const far = Math.max(Number(x), Number(y));
  return AT_ARRIVAL + (1 - AT_ARRIVAL) * clamp01(far / NEAR_ARRIVAL);
}

/**
 * Which game the cabinet numbered `nth` of `setting`'s room holds: anything
 * from near the known ones to like none ever seen on an arcade's floor, and on
 * any other the stranger the deeper it is.
 */
export function slotOf({ room }: Setting, nth: number): Slot {
  const number = numberAt(room, nth);
  const rolls = rollsOf(number).under('strange');
  const strange = rolls.share('one');
  const depth = (room.n - 1) / (DEEPEST_FLOOR - 1);
  // Two throws together keep to the middle, and still reach both ends.
  const strangeness = isArcade(room.n)
    ? ((strange + rolls.share('other')) / 2) * keptIn(room)
    : LUCK * strange + (1 - LUCK) * depth;
  return { number, strangeness: clamp01(strangeness) };
}
