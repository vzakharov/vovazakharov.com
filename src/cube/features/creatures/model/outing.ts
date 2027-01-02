import type { Tended } from '@/cube/shared/backend-protocol';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import {
  nightLasting,
  type OfNight,
  restroomIn,
  type RestroomPace,
  restroomTime,
<<<<<<< HEAD
  type RolledMaze,
=======
>>>>>>> origin/main
  type Room,
  roomAt,
} from '@/cube/entities/world';

import { type Creature, CREATURES, type OfCreature } from './made';

/**
 * How far a creature is out of its paper: how many seconds of its climb out it
 * has `climbedFor`, all of them for as long as it is off the paper, and before
 * dawn back down to 0, its climb in being the one out run backwards.
 */
export type Climbing = OfCreature & { climbedFor: number };

/** Told of the seconds since a night fell. */
export type IntoNight = { sinceDusk: number };

/** How far out it is at a second of some night. */
export type Climbed = Climbing & OfNight & IntoNight;

/** A creature's night out, as it stands at an instant. */
export type Outing = Climbed & {
  /** Seconds until the night is over. */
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

/** Every creature that climbs out of one of `drawings`, which are told by restroom, and the room its own hangs in. */
export const hungIn = (
  drawings: ReadonlyMap<string, Tended>,
): Array<readonly [Creature, Room]> =>
  [...drawings].flatMap(([key, pinned]) => {
    const creature = madeOf(pinned);
    return creature === null ? [] : [[creature, roomAt(key)] as const];
  });

/**
 * Who climbs out of which of `drawings`, each under the key of the room it
 * hangs in, and that room. Nobody does where the world has since made something
 * else of the restroom: the ledger keeps the drawing, and the creature its paper.
 */
export const homesAmong = (
  rolled: RolledMaze,
  drawings: ReadonlyMap<string, Tended>,
): Array<readonly [creature: Creature, home: Room]> =>
  [...drawings].flatMap(([key, pinned]) => {
    const creature = madeOf(pinned);
    const room = roomAt(key);
    return creature === null || restroomIn(rolled, room) === null
      ? []
      : [[creature, room] as const];
  });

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
  const lasts = nightLasting(pace);
  const sinceDusk = throughNight * lasts;
  const untilDawn = lasts - sinceDusk;
  const climbedFor = Math.min(sinceDusk, untilDawn, creature.climbTakes);
  return { creature, night, sinceDusk, untilDawn, climbedFor };
}
