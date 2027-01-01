import type { Ranged } from '@/kernel/shared/typings';

import type { Setting } from '@/cube/entities/world';
import type { Creature, Stay } from '@/cube/features/creatures';

/** Told which of a creature's stays it is. */
export type During = { during: Stay };

/** Told of the rooms of a night as they are gone about. */
export type WithRounds<Round> = {
  /** `setting` is the room of `stay`, which is one no slab has a hole in: found once somebody sees it, and then once, whoever has that room. */
  roundOf: (stay: Stay, setting: Setting) => Round;
};

/** Which of all a creature's deeds of the night it is. */
export type InOrder = { inOrder: number };

/** Something a creature does, `from` when `to` when in seconds since dusk. */
export type DeedOf<Doing extends string> = Ranged & InOrder & { does: Doing };

/** What a creature means to do in one of its stays, by when. */
export type PlannedOf<Deed> = During & { deeds: readonly Deed[] };

/** A room on its way as it is gone about, one stretch after another. */
export type RoundOf<Stretch> = { course: readonly Stretch[] };

/** One night of a creature: all it means to do, and each room of it as it is gone about. */
export type NightOf<Planned, Round> = WithRounds<Round> & {
  planned: readonly Planned[];
};

type ByNight<T> = (
  creature: Creature,
  night: number,
  stays: readonly Stay[],
) => T;

/**
 * Tells the night whose `stays` those are: whatever `plans` tells of the whole
 * of it, and how the room of the `nth` of them is gone about. Each is found
 * once, for as long as it is asked about by the same array.
 */
export function eachNight<Told extends object, Round>(
  plans: ByNight<
    readonly [
      told: Told,
      roundIn: (setting: Setting, stay: Stay, nth: number) => Round,
    ]
  >,
): ByNight<Told & WithRounds<Round>> {
  const nights = new WeakMap<readonly Stay[], Told & WithRounds<Round>>();
  return (creature, night, stays) => {
    const known = nights.get(stays);
    if (known !== undefined) return known;
    const [told, roundIn] = plans(creature, night, stays);
    const rounds = new Map<Stay, Round>();
    const made = {
      ...told,
      roundOf: (stay: Stay, setting: Setting): Round => {
        const found = rounds.get(stay);
        if (found !== undefined) return found;
        const nth = stays.indexOf(stay);
        if (nth === -1) throw new Error('A stay of another night');
        const round = roundIn(setting, stay, nth);
        rounds.set(stay, round);
        return round;
      },
    };
    nights.set(stays, made);
    return made;
  };
}
