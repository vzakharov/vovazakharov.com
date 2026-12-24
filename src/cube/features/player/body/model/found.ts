import type { Find } from '@/cube/entities/world';

import { type Cued, NO_CUES } from './cue';
import { drawerAt, drawerCues, LOOKED_OVER_BY, UP_BY } from './drawer';
import { rise } from './ease';
import type { Told, WithTold } from './step';

/**
 * A `find` a hand has gone to: `reaching` for it; `asking`, the hand on it, for
 * as long as the world has not `told` whether it may be had; then `raising` it
 * to the eyes, a matchbox to be opened there, and pocketing it, or
 * `withdrawing` without it. The stage has lasted `foundFor` seconds.
 */
export type Found = WithTold & {
  find: Find;
  stage: 'reaching' | 'asking' | 'raising' | 'withdrawing';
  foundFor: number;
};

/** The find in a body's hand or on its way there, null where there is none: it walks on meanwhile. */
export type WithFound = { found: Found | null };

/** Seconds the hand takes to reach the find and close on it. */
const REACH_TIME = 0.25;
/** When a find goes down, in seconds from when it left where it lay, and when it is gone. */
const LOOKED_AT = {
  matchbox: { downFrom: LOOKED_OVER_BY, goneBy: 3.35 },
  matches: { downFrom: 0.95, goneBy: 1.4 },
} as const;
/** Seconds an empty hand takes to come away. */
const COME_AWAY = 0.45;

/** A hand setting out for `find`. */
export const reachedFor = (find: Find): Found => ({
  find,
  stage: 'reaching',
  foundFor: 0,
  told: null,
});

/**
 * Where the hands of a body with something `found` are: the right `out` of the
 * way to the find from hanging down, `shut` on it, and `up` of the way from
 * where it lay to before the eyes and then `down` of the way out of sight; the
 * left `helping` of the way to a matchbox's drawer, which is `drawn` of the way
 * out.
 */
export function foundOf({ stage, foundFor: t, find }: Found) {
  const still = { out: 1, shut: 1, up: 0, down: 0, helping: 0, drawn: 0 };
  if (stage === 'reaching') {
    return {
      ...still,
      out: rise(t, 0, REACH_TIME * 0.8),
      shut: rise(t, REACH_TIME * 0.6, REACH_TIME),
    };
  }
  if (stage === 'raising') {
    const { downFrom, goneBy } = LOOKED_AT[find.as];
    return {
      ...still,
      up: rise(t, 0, UP_BY),
      down: rise(t, downFrom, goneBy),
      ...(find.as === 'matchbox' && drawerAt(t)),
    };
  }
  if (stage === 'withdrawing') {
    return {
      ...still,
      out: 1 - rise(t, 0.05, COME_AWAY),
      shut: 1 - rise(t, 0, 0.15),
    };
  }
  return still;
}

/**
 * `was`, what a hand has found, `dt` seconds on, null once it is pocketed or
 * given up. The hand closes on it and stays there until the world has `told`,
 * which it may have before that.
 */
export function foundAfter(
  was: Found | null,
  heard: Told | null,
  dt: number,
): Cued & WithFound {
  if (was === null) return { found: null, cues: NO_CUES };
  const { find, stage, foundFor } = was;
  const told = was.told ?? heard;
  const t = foundFor + dt;
  const found: Found = { ...was, told, foundFor: t };
  const isClosed =
    stage === 'asking' || (stage === 'reaching' && t >= REACH_TIME);
  if (isClosed) {
    if (told === null) {
      return {
        found:
          stage === 'asking'
            ? found
            : { ...found, stage: 'asking', foundFor: 0 },
        cues: NO_CUES,
      };
    }
    const isHad = told === 'done';
    return {
      found: {
        ...found,
        stage: isHad ? 'raising' : 'withdrawing',
        foundFor: 0,
      },
      cues:
        isHad && find.as === 'matches'
          ? [{ cue: 'match', does: 'comes up' }]
          : NO_CUES,
    };
  }
  const isOver =
    (stage === 'raising' && t >= LOOKED_AT[find.as].goneBy) ||
    (stage === 'withdrawing' && t >= COME_AWAY);
  if (isOver) return { found: null, cues: NO_CUES };
  return {
    found,
    cues:
      stage === 'raising' && find.as === 'matchbox'
        ? drawerCues(foundFor, t)
        : NO_CUES,
  };
}
