import { ramp } from '@/scene/shared/lib/ease';

import type { AtEpoch } from '@/cube/shared/lib/clock';
import type { Pinned } from '@/cube/entities/ledger';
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

/** The creature that was made of what is `pinned` in the restroom of key `restroom`; null while nobody has made one, and for a drawing with any `fate`. */
export function madeOf(
  restroom: string,
  pinned: Pinned | undefined,
  creatures: readonly Creature[] = CREATURES,
): Creature | null {
  if (pinned === undefined || pinned.fate !== undefined) return null;
  return (
    creatures.find(
      (creature) =>
        creature.restroom === restroom && creature.pinnedAt === pinned.pinnedAt,
    ) ?? null
  );
}

/**
 * The night out of the creature made of what is `pinned` in the restroom of key
 * `restroom`, whose clock runs at `pace`: null by day, and wherever `madeOf` is.
 * Whatever a creature shows, sounds like or changes asks this first.
 */
export function outingOf(
  restroom: string,
  pinned: Pinned | undefined,
  pace: RestroomPace,
  at: AtEpoch,
  creatures: readonly Creature[] = CREATURES,
): Outing | null {
  const creature = madeOf(restroom, pinned, creatures);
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
