import { ramp } from '@/scene/shared/lib/ease';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { type Cued, NO_CUES } from './cue';
import type { HandsUp } from './look';
import type { Input, MatchOrder } from './step';
import { viewed, type Viewing, viewingAfter } from './viewing';

/** Seconds the hands take to come up, or to go down. */
const UP_TIME = 0.5;
/** Seconds they take to get out of the way of a hand that takes a thing. */
const TUCK_TIME = 0.25;
/** Seconds a match being struck takes to its box, and then along the striker. */
const POISE_TIME = 0.25;
const STROKE_TIME = 0.2;
/** Seconds a match is looked at once it is out. */
const LINGERS = 0.6;
/** Seconds the wrist takes to cock, and then to snap to where the fingers open. */
const COCK_TIME = 0.16;
const SNAP_TIME = 0.09;

/**
 * How a match has burnt: it caught `caughtFor` seconds ago, out or not since, 0
 * before it does, and is `burnt` that far down, 0 to 1.
 */
export type Burnt = { caughtFor: number; burnt: number };

/**
 * A matchbox in the left hand, by the room it was found in, and a match of it
 * in the right: `fresh`, being `struck`, `lit` or `out`, for `stateFor`
 * seconds, or `thrown`, the hand that threw it now empty; an `empty` box has
 * none. The wrist has been flicking the match away for `flickedFor` seconds,
 * null while it is held. The hands go down where they are `away`, and come up
 * again with the box that is `next`, if any: itself, where only its match is
 * gone. One fired before it is held up is `isEager`, and struck once it is.
 * The box is held up to the eyes while there is a `viewing` of it. A `guest` is
 * an empty box, by its room, that comes up for one before the `next` does.
 */
export type InHand = HandsUp &
  Burnt & {
    box: string;
    next: string | null;
    state: 'fresh' | 'empty' | 'struck' | 'lit' | 'out' | 'thrown';
    stateFor: number;
    flickedFor: number | null;
    away: boolean;
    isEager: boolean;
    viewing: Viewing | null;
    guest: string | null;
  };

/** The match a body has in its hands, null where they are free. */
export type WithMatch = { match: InHand | null };

/** A frame of the match in the hands, and the match as the fingers `letGo` of it, in the frame they do. */
type Handled = Cued & WithMatch & { letGo: InHand | null };

/** The box found in room `box` as it starts to come up, a match with it. */
export const takenOut = (box: string, isEager = false): InHand => ({
  box,
  next: null,
  state: 'fresh',
  stateFor: 0,
  caughtFor: 0,
  burnt: 0,
  flickedFor: null,
  handsUp: 0,
  away: false,
  isEager,
  viewing: null,
  guest: null,
});

/** The empty box found in room `box` coming up to be looked at, `next` coming after it. */
const guestOf = (box: string, next: string | null): InHand => ({
  ...takenOut(box),
  next,
  state: 'empty',
  viewing: viewed(true),
});

/** Whether no match has been struck of the box in the hands. */
export const isUnstruck = ({ state }: InHand): boolean =>
  state === 'fresh' || state === 'empty';

/** Whether `match` can be struck: a fresh one, held up and its box not looked at. */
export const isReady = ({ state, handsUp, away, viewing }: InHand): boolean =>
  state === 'fresh' && handsUp === 1 && !away && viewing === null;

/** Whether the hands are done with `match` and its box. */
const isLeaving = ({ state, away, flickedFor, viewing }: InHand): boolean =>
  away ||
  flickedFor !== null ||
  state === 'out' ||
  state === 'thrown' ||
  viewing?.isGuest === true;

/** The box that stays in the hands of a body with `match`, or is on its way there; null where they are to be free. */
export function boxOut(match: InHand | null): string | null {
  if (match === null) return null;
  return isLeaving(match) ? match.next : match.box;
}

/** Whether `match` burns in a hand that is not throwing it. */
export const isBurning = ({ state, flickedFor }: InHand): boolean =>
  state === 'lit' && flickedFor === null;

/** Whether `match` can be put to something to light it, once struck if it is not lit. */
export const canLight = (match: InHand | null): boolean =>
  match !== null && (isBurning(match) || isReady(match));

const towards = (from: number, to: 0 | 1, by: number): number =>
  to === 1 ? Math.min(1, from + by) : Math.max(0, from - by);

/** `match` going into `state`. */
const into = (match: InHand, state: InHand['state']): InHand => ({
  ...match,
  state,
  stateFor: 0,
});

/** `match` being flicked away, from now if it was not yet, for its box to come up again but for `next`. */
export const flicked = (match: InHand, next: string | null = match.box) => ({
  ...match,
  next,
  flickedFor: match.flickedFor ?? 0,
});

/** How far down a match has burnt `t` seconds after it caught, its head at once. */
const burntAt = (t: number): number => 0.1 + 0.9 * ramp(t, 0, MATCH_BURNS_FOR);

const held = (match: InHand | null, cues: Cued['cues'] = NO_CUES): Handled => ({
  match,
  cues,
  letGo: null,
});

/** `match` making way for a look at the empty box `guest`, whatever was to be in the hands to be there after it. */
function asGuest(match: InHand, guest: string): InHand {
  const next = boxOut(match);
  if (match.state === 'struck') return match;
  return isUnstruck(match) || isLeaving(match)
    ? { ...match, guest, next, away: match.away || isUnstruck(match) }
    : { ...flicked(match, next), guest };
}

/**
 * `match` as the hands have it once they hear `order`. The box in them goes
 * away, a match burning in the hand thrown first, and where another is ordered
 * that one is next; ordered again while it goes, it stays; the next one's key
 * pressed again calls that one off. A box to `view` comes up in between, and
 * goes at once for whichever is ordered meanwhile.
 */
function ordered(was: InHand, order: MatchOrder): InHand {
  if (order === 'denied') return was;
  if (typeof order === 'object' && 'view' in order) {
    return asGuest(was, order.view);
  }
  const match = { ...was, guest: null };
  const box = order === 'away' ? null : order.box;
  if (match.viewing?.isGuest === true && !match.away) {
    return { ...match, away: true, next: box };
  }
  if (isLeaving(match)) {
    return isUnstruck(match) && box === match.box
      ? { ...match, away: false, next: null }
      : { ...match, next: box === match.next ? null : box };
  }
  if (match.state === 'struck') return match;
  const next = box === match.box ? null : box;
  return isUnstruck(match)
    ? { ...match, away: true, next }
    : flicked(match, next);
}

/**
 * The box that comes up once `match` has gone down, null for none: its next,
 * but for a used-up one, whose place its `successor` takes.
 */
function upAfter(match: InHand, { left, successor }: Input): string | null {
  const { box, next, state } = match;
  const isCalledFor = next !== null && next !== box;
  const isUsedUp = left === 0 && (next === box || state === 'thrown');
  return isUsedUp && !isCalledFor ? successor : next;
}

/** What comes up in free hands that hear `order`, null for nothing. */
function comingUp(order: MatchOrder | null): InHand | null {
  if (order === null || typeof order === 'string') return null;
  return 'view' in order ? guestOf(order.view, null) : takenOut(order.box);
}

/**
 * What else the body does: whether it is `busy` with an act, whether it has
 * the hands `tucked` away, whether, `isLighting`, it puts the match to
 * something, which does not burn out before that is done, and whether a hand
 * `isCalled` to something in reach by this frame's press.
 */
type Meanwhile = {
  busy: boolean;
  tucked: boolean;
  isLighting: boolean;
  isCalled: boolean;
};

/**
 * `was`, the box and the match in the hands, `dt` seconds on, and null once
 * there is none. `input.match` takes a box out, has the hands done with it, or
 * says the world knows of no such match, which puts it out. `input.fire`
 * strikes the match, at once or as soon as it is held up. Lit, it burns for
 * `MATCH_BURNS_FOR`, or on for as long as it is put to something; out, it is
 * thrown, and its box comes up with another match, or, with none `left` in it,
 * goes down for its `successor`. `input.view` has the box of a match not yet
 * struck looked at, until it is seen or the hands are wanted for anything else,
 * that same key included. `input.isLowered` keeps the hands down for as long as
 * no match of theirs is struck or about to be.
 */
export function matchAfter(
  was: InHand | null,
  input: Input,
  dt: number,
  { busy, tucked, isLighting, isCalled }: Meanwhile,
): Handled {
  const { match: order, left, fire, view, isLowered } = input;
  if (was === null) return held(busy ? null : comingUp(order));
  const isDown = isLowered && was.state === 'fresh' && !was.isEager;
  const stateFor = was.stateFor + dt;
  const handsUp = tucked
    ? towards(was.handsUp, 0, dt / TUCK_TIME)
    : towards(was.handsUp, was.away || isDown ? 0 : 1, dt / UP_TIME);
  const flickedFor = was.flickedFor === null ? null : was.flickedFor + dt;
  const burnt = was.state === 'lit' ? burntAt(stateFor) : was.burnt;
  const hasCaught = was.state === 'lit' || was.caughtFor > 0;
  const caughtFor = hasCaught ? was.caughtFor + dt : 0;
  const viewing = viewingAfter(
    was.viewing,
    dt,
    busy ||
      tucked ||
      isDown ||
      isCalled ||
      fire ||
      view ||
      was.away ||
      (order !== null && order !== 'denied'),
  );
  const aged: InHand = {
    ...was,
    stateFor,
    caughtFor,
    burnt,
    handsUp,
    flickedFor,
    viewing,
  };
  const match = order === null || busy ? aged : ordered(aged, order);
  if (match.away && handsUp === 0) {
    const up = upAfter(match, input);
    const { guest, isEager } = match;
    if (guest !== null && !isEager) return held(guestOf(guest, up));
    return held(up === null ? null : takenOut(up, isEager));
  }
  if (match.state !== 'thrown' && (flickedFor ?? 0) >= COCK_TIME + SNAP_TIME) {
    return {
      ...held({ ...into(match, 'thrown'), away: true }),
      letGo: match,
    };
  }
  switch (match.state) {
    case 'fresh': {
      if (left === 0 && !match.away) {
        return held({ ...into(match, 'empty'), away: true, next: match.box });
      }
      const isEager = match.isEager || (fire && !busy);
      if (isEager && !busy && isReady(match)) {
        return held({ ...into(match, 'struck'), isEager: false });
      }
      const isToBeViewed =
        view &&
        was.viewing === null &&
        !match.away &&
        !isEager &&
        !busy &&
        !tucked &&
        !isDown;
      return held({
        ...match,
        isEager,
        viewing: isToBeViewed ? viewed(false) : viewing,
      });
    }
    case 'struck': {
      if (stateFor >= POISE_TIME + STROKE_TIME) {
        return held(into(match, 'lit'), [{ cue: 'match', does: 'flares' }]);
      }
      const rasps = was.stateFor < POISE_TIME && stateFor >= POISE_TIME;
      return held(match, rasps ? [{ cue: 'match', does: 'rasps' }] : NO_CUES);
    }
    case 'lit': {
      const isSpent = stateFor >= MATCH_BURNS_FOR && !isLighting;
      if (isSpent || order === 'denied') {
        return held({ ...into(match, 'out'), next: match.box }, [
          { cue: 'match', does: isSpent ? 'burns down' : 'goes out' },
        ]);
      }
      return held(match);
    }
    case 'out': {
      const isThrown = stateFor >= LINGERS && !tucked;
      return held(isThrown ? flicked(match, match.next) : match);
    }
    case 'empty': {
      const isSeen = viewing === null || viewing.isOver;
      return held({
        ...match,
        away: match.away || isSeen,
        isEager: match.isEager || (fire && !busy),
      });
    }
    case 'thrown': {
      return held(match);
    }
    default: {
      throw new TypeError(
        `Not a state: ${String(match.state satisfies never)}`,
      );
    }
  }
}

/** How far a match is on its way to its box, and then along the striker, each 0 to 1. */
export function strokeOf(match: InHand): {
  poise: number;
  drawn: number;
} {
  if (isUnstruck(match)) return { poise: 0, drawn: 0 };
  const { state, stateFor } = match;
  if (state !== 'struck') return { poise: 1, drawn: 1 };
  return {
    poise: ramp(stateFor, 0, POISE_TIME),
    drawn: ramp(stateFor, POISE_TIME, POISE_TIME + STROKE_TIME),
  };
}

/** How far a wrist flicking a match away has cocked, and then snapped, each 0 to 1. */
export function flickOf({ flickedFor }: InHand): {
  cocked: number;
  snapped: number;
} {
  const t = flickedFor ?? 0;
  return {
    cocked: ramp(t, 0, COCK_TIME),
    snapped: ramp(t, COCK_TIME, COCK_TIME + SNAP_TIME),
  };
}
