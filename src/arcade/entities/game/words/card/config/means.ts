import type { Handle } from '../../reading';

/**
 * How `K` is got to where it is wanted: `there` in patterns that say where,
 * `anyhow` in those for an aim that says it already.
 */
type Way = { there: readonly string[]; anyhow: readonly string[] };

const same = (...patterns: readonly string[]): Way => ({
  there: patterns,
  anyhow: patterns,
});

/** How the player has a way with a thing. The button's ways are told with the button. */
export const WAYS: Record<Handle, Way> = {
  yourself: same(),
  carry: {
    there: [
      'TOUCH {K.a} TO PICK {K.same} UP. TAKE {K.same} TO {Q.a}.',
      'YOU CAN CARRY {K.many}. TAKE THEM TO {Q.the}.',
    ],
    anyhow: [
      'TOUCH {K.a} TO PICK {K.same} UP.',
      '{K:COME} WITH YOU IF TOUCHED.',
    ],
  },
  shoot: same(),
  lay: same(),
  build: same(),
  push: {
    there: [
      'WALK INTO {K.a} TO PUSH {K.same}. THERE IS NO PULLING.',
      '{K} CAN BE PUSHED, NEVER PULLED.',
    ],
    anyhow: ['WALK INTO {K.a} TO PUSH {K.same}.'],
  },
  trail: same(
    'YOU LEAVE {K} WHEREVER YOU WALK.',
    '{K:LIE} WHEREVER YOU HAVE BEEN.',
  ),
  fill: same(
    'WALK {T.many} FROM WALL TO WALL. WHAT IT CUTS OFF IS YOURS.',
    'LAY {T.many} ACROSS THE FLOOR AND BACK TO THE EDGE TO CLOSE OFF A PIECE.',
  ),
  chase: {
    there: [
      '{K:RUN} FROM YOU. CHASE {K.it} TO {Q.the}.',
      '{K:BE} AFRAID OF YOU. DRIVE {K.it} TO {Q.the}.',
      '{K:FLEE} WHEN YOU COME NEAR. MIND WHICH WAY.',
    ],
    anyhow: [
      '{K:RUN} FROM YOU. USE THAT.',
      '{K:BE} AFRAID OF YOU. DRIVE {K.it}.',
      '{K:FLEE} WHEN YOU COME NEAR. MIND WHICH WAY.',
    ],
  },
  lure: {
    there: [
      '{K:FOLLOW} YOU. LEAD {K.it} TO {Q.the}.',
      '{K:WANT} YOU. RUN TO {Q.the} AND LET {K.it} FOLLOW.',
    ],
    anyhow: ['{K:FOLLOW} YOU. LEAD {K.it}.', '{K:WANT} YOU. LEAD {K.it} ON.'],
  },
  copies: same(
    '{K:GO} WHICHEVER WAY YOU GO. WALLS STOP {K.it}.',
    '{K:DO} AS YOU DO. ONLY A WALL CAN STOP {K.it}.',
  ),
  mirrors: same(
    'YOU GO LEFT, {K:GO} RIGHT. WALLS STOP {K.it}.',
    '{K:GO} THE OPPOSITE WAY TO YOU. WALLS STOP {K.it}.',
  ),
  echoes: same('{K:GO} WHERE YOU WENT, A LITTLE LATER.'),
  circles: {
    there: [
      '{K:CIRCLE} YOU. SWING {K.it} INTO {Q.the}.',
      '{K:GO} ROUND AND ROUND YOU. STAND WHERE {K.they:MEET} {Q.the}.',
    ],
    anyhow: ['{K:CIRCLE} YOU. SWING {K.it} ABOUT.'],
  },
  follows: same('{K:GO} WHERE {T:LIE}.', '{K:FOLLOW} {T}.'),
  scare: same('{K:RUN} FROM {T}.', '{K:BE} AFRAID OF {T}.'),
  undermine: same(
    '{K:FALL} WHEN YOU DIG AWAY WHAT IS UNDER {K.it}.',
    'DIG UNDER {K.a} AND DOWN {K.they:COME}.',
  ),
  call: same(),
  swap: same(),
  knock: {
    there: [
      'RUN INTO {K.a} TO KNOCK {K.same} TO {Q.the}.',
      'KICK {K} TO {Q.the}. {K.they:ROLL} ON WITHOUT YOU.',
    ],
    anyhow: ['RUN INTO {K.a} TO KNOCK {K.same} ALONG.', 'KICK {K} ABOUT.'],
  },
  blast: same(),
  lean: same('{K:SLIDE} WHEREVER THE FLOOR TIPS.', 'TIP THE FLOOR AND {K:SLIDE}.'),
  sent: same(),
  none: same(),
};

/** What the player does to a ball that is to be kept going. */
export const BATTED = [
  '{K:BOUNCE} OFF YOU. KEEP {K.it} GOING.',
  'KNOCK {K.the} BACK AND KEEP {K.it} IN PLAY.',
] as const;

export const MEANS = {
  /** Before the aim can be done, something else has to be. */
  first: ['{do} {K.same} FIRST.', 'EVERY {K.one} MUST FIRST BE {do~ed}.'],
  firstBy: ['FIRST {W} MUST {do} {K.same}.', 'FIRST LET {W} {do} {K.same}.'],
  /** What has been done comes undone by itself. */
  lapses: [
    'IT DOES NOT LAST: IN {n} SECONDS IT IS {K.a} AGAIN.',
    'BE QUICK. {X.a:BE} SOON {K.a} AGAIN.',
  ],
  /** A thing has to be made fit for its work. */
  armed: [
    '{K:BE} NO USE UNTIL {do~ed}. {S.a} WILL DO IT.',
    'TAKE {K.a} TO {S.the} TO {do} {K.same}.',
  ],
  armedOnce: [
    '{K.a:HAVE} TO BE {do~ed} AT {S.the}, AND AGAIN AFTER EVERY USE.',
    'TAKE {K.a} TO {S.the} TO {do} {K.same}. IT WEARS OFF WITH USE.',
  ],
  ripens: [
    '{K.a:NEED} {n} SECONDS TO {do}.',
    'LEAVE {K.a} FOR {n} SECONDS AND IT WILL {do}.',
  ],
  only: [
    'YOU CANNOT DO IT YOURSELF.',
    'DO NOT TRY IT YOURSELF. YOU HAVE NOT THE TRAINING.',
    'YOU MAY ONLY SUPERVISE.',
  ],
  multiplies: [
    '{K:MULTIPLY}. {do} SOME, NOT ALL.',
    'THERE {K:BE} MORE {K} ALL THE TIME.',
  ],
  spreads: ['{K:SPREAD}. {do} SOME, NOT ALL.', '{K:GROW} IF YOU LET {K.it}.'],
  thinned: ['TOO MANY? {VP}.', 'WHEN THERE ARE TOO MANY, {VP}.'],
  wreck: [
    'A CRASH LEAVES {X.a}. {X.a} STOPS THE NEXT ONE TOO.',
    'WHERE TWO MEET THEY LEAVE {X.a}, WHICH IS JUST AS BAD.',
  ],
  wrongOrder: [
    'ONE WRONG AND YOU BEGIN AGAIN.',
    'ONE OUT OF TURN AND IT IS BACK TO THE FIRST.',
  ],
  otherHue: [
    'THE WRONG COLOUR IS TURNED AWAY.',
    'WRONG COLOUR? BACK {K.they:COME}.',
  ],
} as const satisfies Record<string, readonly string[]>;
