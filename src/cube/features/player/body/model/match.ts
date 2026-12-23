import { ramp } from '@/scene/shared/lib/ease';

import type { Cue, Cued } from './cue';
import type { Input } from './step';
import { hasCaught, isRasping, type Stroke, stroked, UNDRAWN } from './stroke';

/** Seconds a match burns, from the stroke that lights it. */
export const BURNS_FOR = 15;

/** Seconds the hands take to come up, or to go down. */
const UP_TIME = 0.5;
/** Seconds the match takes to the striker, or back. */
const POISE_TIME = 0.25;
/** Seconds a match is looked at once it is out. */
const LINGERS = 0.8;
/** Seconds of walking that take a match off the striker unstruck. */
const WALKS_OFF = 0.35;
/** Seconds after it lights that the hand which struck it turns no eye. */
const STRIKES_THROUGH = 0.3;

/**
 * A match in the right hand, `fresh` with the box in the left, `lit` or
 * `out`, for `stateFor` seconds. The hands are `handsUp` of the way before the eyes,
 * and go down where it is `away`; the match is `poise` of the way to the
 * striker, and goes there where it is `poised`, at some `stroke`, `walkedFor`
 * seconds without a stop.
 */
export type InHand = {
  state: 'fresh' | 'lit' | 'out';
  stateFor: number;
  handsUp: number;
  away: boolean;
  poised: boolean;
  poise: number;
  stroke: Stroke;
  walkedFor: number;
};

/** The match a body has in its hands, null where they are free. */
export type WithMatch = { match: InHand | null };

const TAKEN_OUT: InHand = {
  state: 'fresh',
  stateFor: 0,
  handsUp: 0,
  away: false,
  poised: false,
  poise: 0,
  stroke: UNDRAWN,
  walkedFor: 0,
};

/** Whether `match` can be put to something to light it. */
export const isLit = (match: InHand | null): boolean => match?.state === 'lit';

/**
 * Whether the hand's turning strikes `match`, and turns no eye: while it is at
 * the striker, and as the stroke that lit it runs out.
 */
export const isStruck = (match: InHand | null): boolean =>
  match !== null &&
  (match.poised || (match.state === 'lit' && match.stateFor < STRIKES_THROUGH));

const towards = (from: number, to: 0 | 1, by: number): number =>
  to === 1 ? Math.min(1, from + by) : Math.max(0, from - by);

const walks = ({ walk, strafe }: Input): boolean => walk !== 0 || strafe !== 0;

/** `match` at the striker for `dt` seconds more of `input`. */
function atStriker(
  match: InHand,
  input: Input,
  dt: number,
): Cued & { match: InHand } {
  const walkedFor = walks(input) ? match.walkedFor + dt : 0;
  if (walkedFor >= WALKS_OFF) {
    return { match: { ...match, poised: false }, cues: [] };
  }
  const stroke = stroked(match.stroke, input, dt);
  const rasps = isRasping(stroke) && !isRasping(match.stroke);
  const cues: Cue[] = rasps ? [{ cue: 'match', does: 'rasps' }] : [];
  if (!hasCaught(stroke))
    return { match: { ...match, stroke, walkedFor }, cues };
  return {
    match: { ...match, stroke, poised: false, state: 'lit', stateFor: 0 },
    cues: [...cues, { cue: 'match', does: 'flares' }],
  };
}

/**
 * `was`, the match in the hands, `dt` seconds on, and null once there is none.
 * `input.match` takes one out of the box, puts a fresh one back, or says the
 * world knows of no such match, which puts it out. A press, `input.use`, that
 * nothing in reach has answered brings a fresh one to the striker, where it
 * waits for a `stroked` that catches; walking takes it off again. Lit, it burns
 * for `BURNS_FOR`, or on for as long as it is `busy`.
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
  const poise = towards(was.poise, was.poised ? 1 : 0, dt / POISE_TIME);
  const match = { ...was, stateFor, handsUp, poise };
  if (match.away && handsUp === 0) return { match: null, cues: [] };
  if (match.state === 'fresh') {
    if (input.match === 'back in the box') {
      return { match: { ...match, away: true, poised: false }, cues: [] };
    }
    if (match.poised) return atStriker(match, input, dt);
    const ready = handsUp === 1 && !match.away && !busy;
    return input.use && ready
      ? {
          match: { ...match, poised: true, stroke: UNDRAWN, walkedFor: 0 },
          cues: [],
        }
      : { match, cues: [] };
  }
  if (match.state === 'lit') {
    const burnt = stateFor >= BURNS_FOR && !busy;
    return burnt || input.match === 'denied'
      ? {
          match: { ...match, state: 'out', stateFor: 0 },
          cues: [{ cue: 'match', does: 'goes out' }],
        }
      : { match, cues: [] };
  }
  return { match: { ...match, away: stateFor >= LINGERS }, cues: [] };
}

/** How far down a match has burnt, 0 to 1. */
export const burntOf = ({ state, stateFor }: InHand): number =>
  state === 'fresh'
    ? 0
    : state === 'out'
      ? 1
      : 0.1 + 0.9 * ramp(stateFor, 0, BURNS_FOR);
