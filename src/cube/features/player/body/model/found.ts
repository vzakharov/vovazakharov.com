import { ramp } from '@/scene/shared/lib/ease';

import {
  isOpenable,
  looseKey,
  type Takeable,
  type Vec3,
} from '@/cube/entities/world';

import { type Cue, type Cued, NO_CUES } from './cue';
import { drawerAt, isDrawnBetween, LOOKED_OVER_BY, UP_BY } from './drawer';
import { rise } from './ease';
import type { HandsTold, Spread, WithSpread, WithTold } from './step';

/**
 * A `find` a hand has gone to: `reaching` for it; `asking`, the hand on it, for
 * as long as the world has not `told` whether it may be had; then `raising` it
 * to the eyes, to be looked over there, and pocketing it, or `withdrawing`
 * without it. One that `wasCarried` was the player's already, and comes out of
 * the pocket: a pen is `raising` from there, and a sheet is `spread`. The stage
 * has lasted `foundFor` seconds, but for the last: that is how far up the sheet
 * is, going back as it goes down. `overFor` is how far a sheet is turned over, in
 * seconds as well, and `held` where a spread one is, `heldFor` seconds on its
 * way there.
 */
export type Found = WithTold & {
  find: Takeable;
  stage: 'reaching' | 'asking' | 'raising' | 'withdrawing' | 'spread';
  foundFor: number;
  overFor: number;
  held: { at: Vec3; heldFor: number } | null;
  wasCarried: boolean;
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
  /** Held up in both hands, and its back read. */
  read: { downFrom: 4.35, goneBy: 4.85 },
  glanced: { downFrom: 0.95, goneBy: 1.4 },
} as const;

/** Seconds the left hand takes to let go of a sheet that goes down. */
const LETS_GO = 0.2;

/** When a pen with no cap is turned over, in seconds from when it began to come up. */
const TURNED: readonly [from: number, to: number] = [0.55, 1.5];

/** When a sheet just taken is turned over to be read, and turned back, counted so too. */
const READ = { from: 0.85, to: 3.45 };
/** Seconds a sheet takes to be turned over. */
const TURN_TIME = 0.5;

/** Seconds a sheet that is up already takes to where it is to be spread. */
const SETTLE_TIME = 0.25;

/** What is done with `find` while it is before the eyes. */
const doneWith = (find: Takeable): keyof typeof LOOKS =>
  isOpenable(find)
    ? 'opened'
    : find.as === 'pen'
      ? 'turned'
      : find.as === 'haunted-sheet'
        ? 'read'
        : 'glanced';

const JUST_BEGUN = { foundFor: 0, overFor: 0, held: null } as const;

/** A hand setting out for `find`. */
export const reachedFor = (find: Takeable): Found => ({
  ...JUST_BEGUN,
  find,
  stage: 'reaching',
  wasCarried: false,
  told: null,
});

/** `find`, the player's own, starting out of the pocket into `stage`. */
const outOfPocket = (find: Takeable, stage: 'raising' | 'spread'): Found => ({
  ...JUST_BEGUN,
  find,
  stage,
  wasCarried: true,
  told: 'done',
});

/** Whether `found` is a sheet spread out, its face to the eyes and where it is to be. */
export const isSpread = (found: Found | null): boolean =>
  found?.stage === 'spread' &&
  found.foundFor >= UP_BY &&
  found.overFor === 0 &&
  found.held !== null &&
  found.held.heldFor >= SETTLE_TIME;

/**
 * Where the hands of a body with something `found` are: the right `out` of the
 * way to the find from hanging down, `shut` on it, and `up` of the way from
 * where it lay to before the eyes and then `down` of the way out of sight; the
 * left `helping` of the way to the find's drawer or cap, which is `drawn` of
 * the way out, or to the far edge of a sheet; how far the find is `turned`
 * over in the fingers, in whole turns; and how far a sheet is `placed` where it
 * is to be spread, from where one just taken is.
 */
export function foundOf({ stage, foundFor: t, find, overFor, held }: Found) {
  const still = {
    out: 1,
    shut: 1,
    up: 0,
    down: 0,
    helping: 0,
    drawn: 0,
    turned: rise(overFor, 0, TURN_TIME) / 2,
    placed: held === null ? 0 : rise(held.heldFor, 0, SETTLE_TIME),
  };
  if (stage === 'reaching') {
    return {
      ...still,
      out: rise(t, 0, REACH_TIME * 0.8),
      shut: rise(t, REACH_TIME * 0.6, REACH_TIME),
    };
  }
  if (stage === 'raising' || stage === 'spread') {
    const coming = { ...still, up: rise(t, 0, UP_BY) };
    const helping = rise(t, 0.1, UP_BY);
    if (stage === 'spread') return { ...coming, helping };
    const done = doneWith(find);
    const { downFrom, goneBy } = LOOKS[done];
    return {
      ...coming,
      down: rise(t, downFrom, goneBy),
      ...(done === 'opened' && drawerAt(t, find.as === 'pen')),
      ...(done === 'read' && {
        helping: helping - rise(t, downFrom, downFrom + LETS_GO),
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

const RUSTLES: readonly Cue[] = [{ cue: 'sheet' }];

/** What is heard of `find` as it leaves where it lay. */
const leaving = ({ as }: Takeable): readonly Cue[] =>
  as === 'matches'
    ? [{ cue: 'match', does: 'comes up' }]
    : as === 'haunted-sheet'
      ? RUSTLES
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

/** A sheet `dt` seconds on, on its way over where it `isOver` and back where it is not, and what is heard as it sets out. */
function turnedOver(
  { overFor }: Found,
  isOver: boolean,
  dt: number,
): Cued & { overFor: number } {
  const next = isOver
    ? Math.min(TURN_TIME, overFor + dt)
    : Math.max(0, overFor - dt);
  const setsOut = next !== overFor && (overFor === 0 || overFor === TURN_TIME);
  return { overFor: next, cues: setsOut ? RUSTLES : NO_CUES };
}

/**
 * What a body hears of what it has found, what of the player's own it is to
 * bring out, and whether it `isPinning` up a sheet it held open.
 */
type Heard = HandsTold & WithSpread & { isPinning: boolean };

/** `spread`, where it is of the very sheet in the hands. */
const ofThis = ({ find }: Found, spread: Spread | null): Spread | null =>
  spread !== null &&
  find.as === 'haunted-sheet' &&
  looseKey(find) === looseKey(spread.sheet)
    ? spread
    : null;

/**
 * `was`, what is in the hands, as a sheet of the player's own is to be spread,
 * or else a pen of theirs looked at: a sheet they have just taken goes on from
 * where it is, once it is up, and anything else that is theirs is in the
 * pocket. A find that is not theirs yet is left to be had or not.
 */
function broughtOut(
  was: Found | null,
  { spread, penSeen }: Heard,
): Found | null {
  if (was !== null && was.stage !== 'raising') return was;
  if (spread === null) {
    return penSeen === null ? was : outOfPocket(penSeen, 'raising');
  }
  if (was !== null && ofThis(was, spread) !== null) {
    const { downFrom, goneBy } = LOOKS.read;
    const { foundFor: t } = was;
    if (t < UP_BY) return was;
    const upFor = UP_BY * (1 - ramp(t, downFrom, goneBy));
    return { ...was, stage: 'spread', foundFor: upFor, wasCarried: true };
  }
  return {
    ...outOfPocket(spread.sheet, 'spread'),
    held: { at: spread.held, heldFor: SETTLE_TIME },
  };
}

const heldFor = ({ held }: Found): number => held?.heldFor ?? 0;

/**
 * `was`, a sheet spread out, `dt` seconds on: up while it is the one to be
 * `spread` or the body `isPinning` it, and down again once it is neither, out of
 * the way of another.
 */
function spreadAfter(
  was: Found,
  { spread: asked, isPinning }: Heard,
  dt: number,
): Cued & WithFound {
  const spread = ofThis(was, asked);
  const isUp = spread !== null || isPinning;
  const foundFor = isUp
    ? Math.min(UP_BY, was.foundFor + dt)
    : was.foundFor - dt;
  if (!isUp && foundFor <= 0) return { found: null, cues: NO_CUES };
  const { overFor, cues } = turnedOver(was, spread?.isTurned ?? false, dt);
  const at = spread?.held ?? was.held?.at;
  const held = at === undefined ? null : { at, heldFor: heldFor(was) + dt };
  return { found: { ...was, foundFor, overFor, held }, cues };
}

/**
 * `was`, what a hand has found, `dt` seconds on, null once it is pocketed or
 * given up. The hand closes on it and stays there until the world has `told`,
 * which it may have before that. The sheet of `spread` comes out of the pocket
 * for as long as it is given, and the pen of `penSeen` for a look.
 */
export function foundAfter(
  was: Found | null,
  heard: Heard,
  dt: number,
): Cued & WithFound {
  const now = broughtOut(was, heard);
  if (now === null) return { found: null, cues: NO_CUES };
  const { find, stage, foundFor } = now;
  if (stage === 'spread') {
    const next = spreadAfter(now, heard, dt);
    return was === null ? { ...next, cues: RUSTLES } : next;
  }
  const told = now.told ?? heard.told;
  const t = foundFor + dt;
  const found: Found = { ...now, told, foundFor: t };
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
  if (stage !== 'raising') return { found, cues: NO_CUES };
  const isRead = find.as === 'haunted-sheet' && t >= READ.from && t < READ.to;
  const { overFor, cues } = turnedOver(now, isRead, dt);
  return {
    found: { ...found, overFor },
    cues: [...lookedOver(find, foundFor, t), ...cues],
  };
}
