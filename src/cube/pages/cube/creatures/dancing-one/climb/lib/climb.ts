import type { Cried } from '../../../scene';
import type { Feet } from '../../figure';
import { floorOf, LOUD, type Struck } from '../../numbers';
import { bodyOut } from './body-out';
import { feetOut, feetStep } from './feet-out';
import {
  BODY_BY,
  type Climb,
  type Hits,
  hitsOf,
  OUT_AT,
  whenIn,
} from './way-out';

/** What is heard of a climb beside their steps, by the second of the night that is at. */
function cries(climb: Climb, hits: Hits): Cried[] {
  const heard: readonly Cried[] = [
    ['pop', OUT_AT['right-shoe'], 0.35],
    ['pop', OUT_AT['left-shoe'], 0.35],
    ['rustle', OUT_AT.legs, 0.3],
    ['knock', hits.feetOnPan, 0.45],
    ['knock', hits.feetOnFloor, 0.45],
    ['rustle', OUT_AT['left-leg'], 0.5],
    ['rustle', OUT_AT['right-leg'], 0.5],
    ['scrape', OUT_AT['left-sleeve'], 0.35],
    ['scrape', OUT_AT['right-sleeve'], 0.35],
    ['pop', OUT_AT.head, 0.7],
    ['rustle', BODY_BY.loose, 0.6],
    ['thud', hits.bodyOnPan, 0.5],
    ['thud', hits.bodyOnFloor, 0.5],
    ['rustle', BODY_BY.there, 0.4],
  ];
  return heard.map(([cue, at, loud]) => [cue, whenIn(climb, at), loud]);
}

/** The steps of a climb still heard at an instant of it. */
function stepsHeard(climb: Climb, hits: Hits, feet: Feet): Struck[] {
  const { climbedFor: t, beats } = climb;
  const now = Math.floor(beats.at(whenIn(climb, t)));
  const done = feetStep(climb, hits, now - 1);
  if (done === null || done.does === 'rest') return [];
  const loud = t < hits.feetOnPan ? 0.12 : t < hits.feetOnFloor ? 0.24 : LOUD;
  return [
    {
      landsAt: beats.of(now),
      cue: 'knock',
      loudness: loud,
      source: floorOf(feet),
    },
  ];
}

/** Both of them at an instant of their climb out of the sheet, or of the one back in, and what is heard of that. */
export function climbing(climb: Climb) {
  const hits = hitsOf(climb);
  const [body, feet] = [bodyOut(climb, hits), feetOut(climb, hits)];
  return {
    body,
    feet,
    struck: stepsHeard(climb, hits, feet.held),
    cries: cries(climb, hits),
  };
}
