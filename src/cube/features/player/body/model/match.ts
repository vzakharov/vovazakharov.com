import { ramp } from '@/scene/shared/lib/ease';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import { type Cued, NO_CUES } from './cue';
import type { HandsUp } from './look';
import type { Input, MatchOrder } from './step';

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
 * again with the box that is `next`, if any.
 */
export type InHand = HandsUp &
  Burnt & {
    box: string;
    next: string | null;
    state: 'fresh' | 'empty' | 'struck' | 'lit' | 'out' | 'thrown';
    stateFor: number;
    flickedFor: number | null;
    away: boolean;
  };

/** The match a body has in its hands, null where they are free. */
export type WithMatch = { match: InHand | null };

/** A frame of the match in the hands, and the match as the fingers `letGo` of it, in the frame they do. */
type Handled = Cued & WithMatch & { letGo: InHand | null };

const takenOut = (box: string): InHand => ({
  box,
  next: null,
  state: 'fresh',
  stateFor: 0,
  caughtFor: 0,
  burnt: 0,
  flickedFor: null,
  handsUp: 0,
  away: false,
});

/** Whether no match has been struck of the box in the hands, whose right one is then free to take a thing. */
export const isUnstruck = ({ state }: InHand): boolean =>
  state === 'fresh' || state === 'empty';

/** Whether a press asks a match of the box in the hands: one held up, none of it struck. */
export const isHeldUp = (match: InHand): boolean =>
  isUnstruck(match) && match.handsUp === 1 && !match.away;

/** Whether a press can strike `match`: a fresh one, held up. */
const isReady = (match: InHand): boolean =>
  match.state === 'fresh' && isHeldUp(match);

/** Whether the hands are done with `match` and its box. */
const isLeaving = ({ state, away, flickedFor }: InHand): boolean =>
  away || flickedFor !== null || state === 'out' || state === 'thrown';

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

/** `match` being flicked away, from now if it was not yet. */
export const flicked = (match: InHand): InHand => ({
  ...match,
  flickedFor: match.flickedFor ?? 0,
});

/** How far down a match has burnt `t` seconds after it caught, its head at once. */
const burntAt = (t: number): number => 0.1 + 0.9 * ramp(t, 0, MATCH_BURNS_FOR);

const held = (match: InHand | null, cues: Cued['cues'] = NO_CUES): Handled => ({
  match,
  cues,
  letGo: null,
});

/**
 * `match` as the hands have it once they hear `order`. The box in them goes
 * away, a match burning in the hand thrown first, and where another is ordered
 * that one is next; ordered again while it goes, it stays; the next one's
 * key pressed again calls that one off.
 */
function ordered(match: InHand, order: MatchOrder): InHand {
  if (order === 'denied') return match;
  const box = order === 'away' ? null : order.box;
  if (isLeaving(match)) {
    return isUnstruck(match) && box === match.box
      ? { ...match, away: false, next: null }
      : { ...match, next: box === match.next ? null : box };
  }
  if (match.state === 'struck') return match;
  const next = box === match.box ? null : box;
  return isUnstruck(match)
    ? { ...match, away: true, next }
    : { ...flicked(match), next };
}

/** What else the body does: whether it is `busy` with an act, and whether that has the hands `tucked` away. */
type Meanwhile = { busy: boolean; tucked: boolean };

/**
 * `was`, the box and the match in the hands, `dt` seconds on, and null once
 * there is none. `input.match` takes a box out, has the hands done with it, or
 * says the world knows of no such match, which puts it out; `input.isEmpty`
 * tells whether there is a match in the box. A press, `input.use`, strikes the
 * one that is there, or slides an empty box open. Lit, a match burns for
 * `MATCH_BURNS_FOR`, or on for as long as the body is `busy`; out, it is
 * thrown.
 */
export function matchAfter(
  was: InHand | null,
  input: Input,
  dt: number,
  { busy, tucked }: Meanwhile,
): Handled {
  const { match: order, isEmpty, use } = input;
  if (was === null) {
    const box = typeof order === 'object' ? order?.box : undefined;
    return held(box === undefined || busy ? null : takenOut(box));
  }
  const stateFor = was.stateFor + dt;
  const handsUp = tucked
    ? towards(was.handsUp, 0, dt / TUCK_TIME)
    : towards(was.handsUp, was.away ? 0 : 1, dt / UP_TIME);
  const flickedFor = was.flickedFor === null ? null : was.flickedFor + dt;
  const burnt = was.state === 'lit' ? burntAt(stateFor) : was.burnt;
  const hasCaught = was.state === 'lit' || was.caughtFor > 0;
  const caughtFor = hasCaught ? was.caughtFor + dt : 0;
  const aged = { ...was, stateFor, caughtFor, burnt, handsUp, flickedFor };
  const match = order === null || busy ? aged : ordered(aged, order);
  if (match.away && handsUp === 0) {
    return held(match.next === null ? null : takenOut(match.next));
  }
  if (match.state !== 'thrown' && (flickedFor ?? 0) >= COCK_TIME + SNAP_TIME) {
    return {
      ...held({ ...into(match, 'thrown'), away: true }),
      letGo: match,
    };
  }
  switch (match.state) {
    case 'fresh': {
      if (isEmpty) return held(into(match, 'empty'));
      const isStruck = use && !busy && isReady(match);
      return held(isStruck ? into(match, 'struck') : match);
    }
    case 'empty': {
      if (!isEmpty) return held(into(match, 'fresh'));
      const isTried = use && !busy && isHeldUp(match);
      return held(match, isTried ? [{ cue: 'matchbox' }] : NO_CUES);
    }
    case 'struck': {
      if (stateFor >= POISE_TIME + STROKE_TIME) {
        return held(into(match, 'lit'), [{ cue: 'match', does: 'flares' }]);
      }
      const rasps = was.stateFor < POISE_TIME && stateFor >= POISE_TIME;
      return held(match, rasps ? [{ cue: 'match', does: 'rasps' }] : NO_CUES);
    }
    case 'lit': {
      const isSpent = stateFor >= MATCH_BURNS_FOR && !busy;
      if (isSpent || order === 'denied') {
        return held(into(match, 'out'), [
          { cue: 'match', does: isSpent ? 'burns down' : 'goes out' },
        ]);
      }
      return held(match);
    }
    case 'out': {
      return held(stateFor >= LINGERS ? flicked(match) : match);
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
