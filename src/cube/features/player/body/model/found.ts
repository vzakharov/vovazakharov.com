import { isOpenable, type Takeable } from '@/cube/entities/world';

import { type Cue, type Cued, NO_CUES } from './cue';
import { drawerAt, isDrawnBetween, LOOKED_OVER_BY, UP_BY } from './drawer';
import { rise } from './ease';
import type { Told, WithTold } from './step';

/**
 * A `find` a hand has gone to: `reaching` for it; `asking`, the hand on it, for
 * as long as the world has not `told` whether it may be had; then `raising` it
 * to the eyes, to be looked over there, and pocketing it, or `withdrawing`
 * without it. The stage has lasted `foundFor` seconds.
 */
export type Found = WithTold & {
  find: Takeable;
  stage: 'reaching' | 'asking' | 'raising' | 'withdrawing';
  foundFor: number;
};

/** The find in a body's hand or on its way there, null where there is none: it walks on meanwhile. */
export type WithFound = { found: Found | null };

/** Seconds the hand takes to reach the find and close on it. */
const REACH_TIME = 0.25;
/** Seconds an empty hand takes to come away. */
const COME_AWAY = 0.45;

/** How long a find is looked over, by what is done with it meanwhile. */
const LOOKS = {
  /** Drawn open, looked into and shut. */
  opened: { downFrom: LOOKED_OVER_BY, goneBy: 3.35 },
  /** Turned over in the fingers. */
  turned: { downFrom: 1.75, goneBy: 2.2 },
  /** Held up in both hands. */
  spread: { downFrom: 1.7, goneBy: 2.2 },
  glanced: { downFrom: 0.95, goneBy: 1.4 },
} as const;

/** Seconds the left hand takes to let go of a sheet that goes down. */
const LETS_GO = 0.2;

/** When a pen with no cap is turned over, in seconds from when it began to come up. */
const TURNED: readonly [from: number, to: number] = [0.55, 1.5];

/** What is done with `find` while it is before the eyes. */
const doneWith = (find: Takeable): keyof typeof LOOKS =>
  isOpenable(find)
    ? 'opened'
    : find.as === 'pen'
      ? 'turned'
      : find.as === 'sheet'
        ? 'spread'
        : 'glanced';

/** A hand setting out for `find`. */
export const reachedFor = (find: Takeable): Found => ({
  find,
  stage: 'reaching',
  foundFor: 0,
  told: null,
});

/**
 * Where the hands of a body with something `found` are: the right `out` of the
 * way to the find from hanging down, `shut` on it, and `up` of the way from
 * where it lay to before the eyes and then `down` of the way out of sight; the
 * left `helping` of the way to the find's drawer or cap, which is `drawn` of
 * the way out, or to the far edge of a sheet; and how far the find is `turned`
 * over in the fingers.
 */
export function foundOf({ stage, foundFor: t, find }: Found) {
  const still = {
    out: 1,
    shut: 1,
    up: 0,
    down: 0,
    helping: 0,
    drawn: 0,
    turned: 0,
  };
  if (stage === 'reaching') {
    return {
      ...still,
      out: rise(t, 0, REACH_TIME * 0.8),
      shut: rise(t, REACH_TIME * 0.6, REACH_TIME),
    };
  }
  if (stage === 'raising') {
    const done = doneWith(find);
    const { downFrom, goneBy } = LOOKS[done];
    return {
      ...still,
      up: rise(t, 0, UP_BY),
      down: rise(t, downFrom, goneBy),
      ...(done === 'opened' && drawerAt(t, find.as === 'pen')),
      ...(done === 'spread' && {
        helping: rise(t, 0.1, UP_BY) - rise(t, downFrom, downFrom + LETS_GO),
      }),
      ...(done === 'turned' && { turned: rise(t, ...TURNED) }),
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

/** What is heard of `find` as it leaves where it lay. */
const leaving = ({ as }: Takeable): readonly Cue[] =>
  as === 'matches'
    ? [{ cue: 'match', does: 'comes up' }]
    : as === 'sheet'
      ? [{ cue: 'sheet' }]
      : NO_CUES;

/** What is heard of `find` between its `before` and `t` seconds of being looked over. */
const lookedOver = (
  find: Takeable,
  before: number,
  t: number,
): readonly Cue[] =>
  isOpenable(find) && isDrawnBetween(before, t)
    ? [{ cue: find.as === 'pen' ? 'cap' : 'matchbox' }]
    : NO_CUES;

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
      cues: isHad ? leaving(find) : NO_CUES,
    };
  }
  const isOver =
    (stage === 'raising' && t >= LOOKS[doneWith(find)].goneBy) ||
    (stage === 'withdrawing' && t >= COME_AWAY);
  if (isOver) return { found: null, cues: NO_CUES };
  return {
    found,
    cues: stage === 'raising' ? lookedOver(find, foundFor, t) : NO_CUES,
  };
}
