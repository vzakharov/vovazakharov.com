import type { Aim } from '../../../design';
import type { Figure } from '../../speech';

// What wins the round, as an order. In every pattern of the card `K` is what it
// is about, `W` who does it, `Q` where, `do` the verb for it, `n` a number.

export const WINS: Record<Aim['want'], readonly string[]> = {
  none: ['BE RID OF {K.all}', 'SEE THE LAST OF {K.all}', 'LEAVE {K.no} BEHIND'],
  many: ['HAVE {n} {K.units} AT ONCE', 'GET {n} {K.units} GOING AT ONCE'],
  tally: ['{do} {n} {K.many}', '{do} {n} {K.many} IN ALL'],
  last: [
    'STAY ALIVE FOR {n} SECONDS',
    'LAST {n} SECONDS',
    'STILL BE HERE IN {n} SECONDS',
  ],
  band: [
    'KEEP {least} TO {most} {K.units} FOR {n} SECONDS',
    'KEEP IT AT {least} TO {most} {K.units} FOR {n} SECONDS',
  ],
  cover: [
    'COVER {n}% OF THE FLOOR IN {K.many}',
    'FILL {n}% OF THE FLOOR WITH {K.many}',
  ],
  apart: [
    'GET {K.all} LEFT AND {Q.all} RIGHT',
    'PART THEM: {K} LEFT, {Q} RIGHT',
  ],
  together: [
    'GET {K.all} INTO ONE HUDDLE',
    'BRING {K.all} TOGETHER IN ONE SPOT',
  ],
  joined: [
    'JOIN {K.the} TO {Q.a} WITH {W.many}',
    'LAY {W.many} FROM {K.the} TO {Q.a}',
  ],
  penned: ['WALL IN {K.every}', 'SHUT IN {K.all}'],
  order: [
    '{do} {K.the} IN THE ORDER THEY LIGHT UP',
    '{do} {K.the} AS THEY LIGHT UP, IN ORDER',
  ],
};

/** The same aims, where who does it or what comes of it makes another job of them. */
export const WINS_BY = {
  yours: ['{do} {K.all}', '{do} {K.every}', '{do} EVERY LAST {K.one}'],
  others: ['HAVE {W} {do} {K.all}', 'LET {W} {do} {K.all}'],
  othersSome: ['HAVE {W} {do} {n} {K.many}', 'LET {W} {do} {n} {K.many}'],
  covered: ['PUT {W.a} ON {K.every}', 'PUSH {W.a} ONTO {K.every}'],
  there: ['BRING {n} {K.many} TO {Q.the}', 'SEE {n} {K.many} TO {Q.the}'],
  scored: [
    'GET {K.the} INTO {Q.the} {n} TIMES',
    'SEE {K.the} INTO {Q.the} {n} TIMES',
  ],
  sorted: [
    'SORT {n} {K.many} BY COLOUR INTO {Q.the}',
    'GET {n} {K.many} TO {Q.the} OF THEIR COLOUR',
  ],
  crashed: ['CRASH {K} INTO EACH OTHER {n} TIMES'],
  points: ['MAKE {n} POINTS'],
  laps: [
    'GO ROUND {n} TIMES, BY EVERY {K.one}',
    'GO {n} TIMES ROUND. MISS NO {K.one}',
    'DO {n} LAPS, PAST EVERY {K.one}',
  ],
  ordered: [
    'HAVE {W} {do} {K.the} IN THE ORDER THEY LIGHT UP',
    'GET {W} TO {K.the} AS THEY LIGHT UP',
  ],
} as const satisfies Record<string, readonly string[]>;

/** What is done with a thing that is touched and stays. */
export const TOUCHES: Partial<Record<Figure, readonly string[]>> = {
  person: ['GREET', 'TAP'],
  beast: ['PAT'],
  bell: ['RING'],
  lamp: ['TAP'],
  key: ['PLAY', 'TAP'],
  letter: ['TAP'],
  hand: ['SHAKE'],
  door: ['KNOCK ON'],
  house: ['VISIT'],
};

export const TOUCHES_ANYTHING = ['TOUCH', 'TAP', 'VISIT'] as const;
