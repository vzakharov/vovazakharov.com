import type { Tended } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  NIGHT,
  type OfNight,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';

import { type Creature, CREATURES, type OfCreature } from './made';

const HOUR = 3600;

/**
 * How far a creature is out of its paper: how many seconds of its climb out it
 * has `climbedFor`, all of them for as long as it is off the paper, and before
 * dawn back down to 0, its climb in being the one out run backwards.
 */
export type Climbing = OfCreature & { climbedFor: number };

/** A creature's night out, as it stands at an instant. */
export type Outing = Climbing &
  OfNight & {
    /** Seconds since the night fell, and until it is over. */
    sinceDusk: number;
    untilDawn: number;
  };

/** The creature that climbs out of what is `pinned`; null while nobody has made one, and for a drawing with any `fate`. */
export function madeOf(
  pinned: Tended | undefined,
  creatures: readonly Creature[] = CREATURES,
): Creature | null {
  if (pinned === undefined || pinned.fate !== undefined) return null;
  return creatures.find(({ name }) => name === pinned.creature) ?? null;
}

/**
 * The night out of the creature that climbs out of what is `pinned` in a
 * restroom whose clock runs at `pace`: null by day, and wherever `madeOf` is.
 * Whatever a creature shows, sounds like or changes asks this first.
 */
export function outingOf(
  pinned: Tended | undefined,
  pace: RestroomPace,
  at: AtEpoch,
  creatures: readonly Creature[] = CREATURES,
): Outing | null {
  const creature = madeOf(pinned, creatures);
  if (creature === null) return null;
  const { night, throughNight } = restroomTime(pace, at);
  if (throughNight === null) return null;
  const lasts = (NIGHT.hours * HOUR) / pace.speedup;
  const sinceDusk = throughNight * lasts;
  const untilDawn = lasts - sinceDusk;
  const climbedFor = Math.min(sinceDusk, untilDawn, creature.climbTakes);
  return { creature, night, sinceDusk, untilDawn, climbedFor };
}
