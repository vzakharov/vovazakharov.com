import { ramp } from '@/scene/shared/lib/ease';

import { MATCH_BURNS_FOR } from '@/cube/shared/backend-protocol';

import type { Cued } from './cue';
import type { HandsUp } from './look';
import type { Input } from './step';

/** Seconds the hands take to come up, or to go down. */
const UP_TIME = 0.5;
/** Seconds a match being struck takes to its box, and then along the striker. */
const POISE_TIME = 0.25;
const STROKE_TIME = 0.2;
/** Seconds a match is looked at once it is out. */
const LINGERS = 0.8;

/**
 * A match in the right hand: `fresh` with the box in the left, being `struck`,
 * `lit` or `out`, for `stateFor` seconds. The hands go down where it is
 * `away`.
 */
export type InHand = HandsUp & {
  state: 'fresh' | 'struck' | 'lit' | 'out';
  stateFor: number;
  away: boolean;
};

/** The match a body has in its hands, null where they are free. */
export type WithMatch = { match: InHand | null };

const TAKEN_OUT: InHand = {
  state: 'fresh',
  stateFor: 0,
  handsUp: 0,
  away: false,
};

/** Whether a press can strike `match`: a fresh one, held up. */
export const isReady = (match: InHand): boolean =>
  match.state === 'fresh' && match.handsUp === 1 && !match.away;

/** Whether `match` can be put to something to light it, once struck if it is not lit. */
export const canLight = (match: InHand | null): boolean =>
  match !== null && (match.state === 'lit' || isReady(match));

const towards = (from: number, to: 0 | 1, by: number): number =>
  to === 1 ? Math.min(1, from + by) : Math.max(0, from - by);

/** `match` going into `state`. */
const into = (match: InHand, state: InHand['state']): InHand => ({
  ...match,
  state,
  stateFor: 0,
});

/**
 * `was`, the match in the hands, `dt` seconds on, and null once there is none.
 * `input.match` takes one out of the box, puts a fresh one back, or says the
 * world knows of no such match, which puts it out. A press, `input.use`,
 * strikes one that `isReady`. Lit, it burns for
 * `MATCH_BURNS_FOR`, or on for as long as the body is `busy`.
 */
export function matchAfter(
  was: InHand | null,
  input: Input,
  dt: number,
  busy: boolean,
): Cued & WithMatch {
  if (was === null) {
    const taken = input.match === 'out of the box' && !busy;
    return { match: taken ? TAKEN_OUT : null, cues: [] };
  }
  const stateFor = was.stateFor + dt;
  const handsUp = towards(was.handsUp, was.away ? 0 : 1, dt / UP_TIME);
  const match = { ...was, stateFor, handsUp };
  if (match.away && handsUp === 0) return { match: null, cues: [] };
  switch (match.state) {
    case 'fresh': {
      if (input.match === 'back in the box') {
        return { match: { ...match, away: true }, cues: [] };
      }
      const isStruck = input.use && !busy && isReady(match);
      return { match: isStruck ? into(match, 'struck') : match, cues: [] };
    }
    case 'struck': {
      if (stateFor >= POISE_TIME + STROKE_TIME) {
        return {
          match: into(match, 'lit'),
          cues: [{ cue: 'match', does: 'flares' }],
        };
      }
      const rasps = was.stateFor < POISE_TIME && stateFor >= POISE_TIME;
      return { match, cues: rasps ? [{ cue: 'match', does: 'rasps' }] : [] };
    }
    case 'lit': {
      const burnt = stateFor >= MATCH_BURNS_FOR && !busy;
      return burnt || input.match === 'denied'
        ? {
            match: into(match, 'out'),
            cues: [{ cue: 'match', does: burnt ? 'burns down' : 'goes out' }],
          }
        : { match, cues: [] };
    }
    case 'out': {
      return { match: { ...match, away: stateFor >= LINGERS }, cues: [] };
    }
    default: {
      throw new TypeError(
        `Not a state: ${String(match.state satisfies never)}`,
      );
    }
  }
}

/** How far a match is on its way to its box, and then along the striker, each 0 to 1. */
export function strokeOf({ state, stateFor }: InHand): {
  poise: number;
  drawn: number;
} {
  if (state === 'fresh') return { poise: 0, drawn: 0 };
  if (state !== 'struck') return { poise: 1, drawn: 1 };
  return {
    poise: ramp(stateFor, 0, POISE_TIME),
    drawn: ramp(stateFor, POISE_TIME, POISE_TIME + STROKE_TIME),
  };
}

/** How far down a match has burnt, 0 to 1. */
export function burntOf({ state, stateFor }: InHand): number {
  if (state === 'out') return 1;
  return state === 'lit' ? 0.1 + 0.9 * ramp(stateFor, 0, MATCH_BURNS_FOR) : 0;
}
