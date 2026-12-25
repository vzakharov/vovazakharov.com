import type { Terms } from '../../../design';
import type { Voice } from '../../speech';

// In every pattern of the card `K` is what the rule is about, `W` who does it,
// `X` what becomes of it, `Q` where it has to be, `do` a verb and `n` a number.

/** How an aim is put to the player by each voice; `{VP}` is the aim as an order. */
export const FRAMES: Record<Voice, readonly string[]> = {
  plain: ['{VP}.', '{VP}.', '{VP}. THAT IS ALL.', 'YOUR JOB: {VP}.'],
  eager: [
    "LET'S {VP}!",
    'PLEASE {VP}!',
    'YOU MUST {VP}! OK?',
    '{VP}! VERY FUN!',
    'TODAY WE {VP}!',
  ],
  stern: [
    'YOU ARE REQUIRED TO {VP}.',
    '{VP}. NO EXCUSES.',
    'PLAYERS SHALL {VP}.',
    '{VP}, AS PER REGULATIONS.',
  ],
  loud: ['{VP}!', '{VP}! NOW!', 'CAN YOU {VP}?', '{VP}, IF YOU DARE!'],
  polite: [
    'KINDLY {VP}.',
    'WOULD YOU {VP}? THANK YOU.',
    '{VP}, IF YOU WOULD BE SO GOOD.',
    'IF IT IS NO TROUBLE, {VP}.',
  ],
};

/** On what terms a thing is done, said after what is done. */
export const ON_TERMS: Record<Terms, readonly string[]> = {
  any: [''],
  above: [' BY LANDING ON {K.it}', ' FROM ABOVE', ' WITH YOUR BOOTS'],
  dashing: [' AT A RUN', ' AT FULL TILT', ' BY RAMMING {K.it}'],
  behind: [' FROM BEHIND', ' FROM BEHIND, UNSEEN'],
  'same-hue': [' IN THEIR OWN COLOUR', ' WHILE YOU WEAR THEIR COLOUR'],
  'other-hue': [' IN THE OTHER COLOUR'],
};

/** What is to be done to every one of a kind, `do` being who-does-it's verb for it. */
export const EACH = {
  yours: ['{do} {K.all}', '{do} {K.every}'],
  shot: ['SHOOT {K.all}', 'SHOOT DOWN {K.all}', '{do} {K.all}'],
  shotInto: ['{do} {K.all} WITH {W.many}', '{do} {K.every} WITH {W.a}'],
  others: [
    'HAVE {W} {do} {K.all}',
    'LET {W} {do} {K.all}',
    'GET {W} TO {do} {K.all}',
  ],
  over: ['KNOCK {K.all} OFF THE EDGE', 'PUT {K.all} OVER THE EDGE'],
  /** It is met by a tile: goes into it, or has it creep over it. */
  into: ['GET {K.all} INTO {W}', 'SEE {K.all} INTO {W}'],
  crash: [
    'MAKE {K} RUN INTO EACH OTHER',
    'HAVE {K} CRASH INTO EACH OTHER TILL NONE IS LEFT',
  ],
  crept: ['{do} {K.all} WITH {W}', 'LET {W} {do} {K.all}'],
  burnt: ['LET {W} EAT UP {K.all}', 'SET {W} ON {K.all}'],
  covered: ['PUT {W.a} ON {K.every}', 'PUSH {W.a} ONTO {K.every}'],
  somehow: ['BE RID OF {K.all}', 'SEE THE LAST OF {K.all}'],
} as const satisfies Record<string, readonly string[]>;

/** What is to be done so many times. */
export const COUNTED = {
  yours: ['{do} {n} {K.many}', '{do} {n} {K.many} IN ALL'],
  shot: ['SHOOT {n} {K.many}', 'SHOOT DOWN {n} {K.many}'],
  others: ['HAVE {W} {do} {n} {K.many}', 'LET {W} {do} {n} {K.many}'],
  into: [
    'BRING {n} {K.many} TO {W.the}',
    'GET {n} {K.many} TO {W.the}',
    'SEE {n} {K.many} TO {W.the}',
  ],
  intoOwn: [
    'GET {n} {K.many} TO {W.the} OF THE SAME COLOUR',
    'SORT {n} {K.many} BY COLOUR INTO {W.the}',
  ],
  escorted: [
    'SEE {n} {K.many} SAFELY TO {W.the}',
    'GET {n} {K.many} TO {W.the} ALIVE',
  ],
  crash: ['CRASH {K} INTO EACH OTHER {n} TIMES'],
  somehow: ['SEE TO {n} {K.many}'],
} as const satisfies Record<string, readonly string[]>;

export const OTHER_AIMS = {
  many: ['HAVE {n} {K.many} AT ONCE', 'GET {n} {K.many} STANDING'],
  grown: ['GROW {n} {K.many}', 'RAISE {n} {K.many}'],
  last: [
    'STAY ALIVE FOR {n} SECONDS',
    'LAST {n} SECONDS',
    'STILL BE HERE IN {n} SECONDS',
  ],
  lastWith: [
    'KEEP {V.many} ALIVE FOR {n} SECONDS',
    'LOOK AFTER {V.the} FOR {n} SECONDS',
  ],
  lastOn: [
    'KEEP UP {meter} FOR {n} SECONDS',
    'MAKE {meter} LAST {n} SECONDS',
  ],
  band: [
    'KEEP {least} TO {most} {K.many} FOR {n} SECONDS',
    'HOLD {K.the} AT {least} TO {most} FOR {n} SECONDS',
  ],
  bandOf: [
    'KEEP {least} TO {most} SQUARES OF {K.one} FOR {n} SECONDS',
    'HOLD {K.the} AT {least} TO {most} SQUARES FOR {n} SECONDS',
  ],
  cover: ['COVER {n}% OF THE FLOOR IN {K.one}', 'FILL {n}% OF IT WITH {K.one}'],
  apart: [
    'GET {L.all} LEFT AND {R.all} RIGHT',
    'PART THEM: {L.many} LEFT, {R.many} RIGHT',
  ],
  together: [
    'GET {K.all} INTO ONE HUDDLE',
    'BRING {K.all} TOGETHER IN ONE SPOT',
    'CROWD {K.all} INTO ONE CORNER OR OTHER',
  ],
  joined: [
    'JOIN {K.the} TO {Q.a} WITH {W.many}',
    'LAY {W.many} FROM {K.the} TO {Q.a}',
  ],
  penned: [
    'WALL IN {K.every} WITH {W.many}',
    'SHUT IN {K.every} WITH {W.many}',
    'LEAVE {K.no} MORE THAN {n} SQUARES TO ROAM',
  ],
  order: [
    '{do} {K.the} IN THE ORDER THEY LIGHT UP',
    '{do} {K.the} AS THEY LIGHT UP, IN ORDER',
  ],
  orderBy: [
    'HAVE {W} {do} {K.the} IN THE ORDER THEY LIGHT UP',
    'GET {W} TO {K.the} IN THE ORDER THEY LIGHT UP',
  ],
} as const satisfies Record<string, readonly string[]>;
