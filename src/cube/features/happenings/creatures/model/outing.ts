import { ramp } from '@/scene/shared/lib/ease';

import type { Tended } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  NIGHT,
  type OfNight,
  type RestroomPace,
  restroomTime,
} from '@/cube/entities/world';

import { type Creature, CREATURES, type OfCreature } from './made';

/** Seconds a creature takes to climb out of its drawing at nightfall, and to climb back in before dawn. */
export const CLIMBS = 24;

const HOUR = 3600;

/** How much of a creature is off its paper: 0 on it, 1 from the end of its climb out to the start of its climb back. */
export type OffPaper = { offPaper: number };

/** A creature's night out, as it stands at an instant. */
export type Outing = OffPaper &
  OfCreature &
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
  const offPaper = Math.min(
    ramp(sinceDusk, 0, CLIMBS),
    ramp(untilDawn, 0, CLIMBS),
  );
  return { creature, night, sinceDusk, untilDawn, offPaper };
}
