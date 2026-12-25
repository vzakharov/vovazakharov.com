import type { Edges, Loss } from '../../../design';

/** How a thing goes about, where the player has to know it. */
export const GOES = {
  chase: ['{K:RUN} AFTER {W}.', '{K:CHASE} {W}.', '{K:WANT} {W}. BADLY.'],
  flee: ['{K:RUN} FROM {W}.', '{K:BE} AFRAID OF {W}.'],
  follow: ['{K:FOLLOW} {W}.', 'WHERE {W:GO}, {K:FOLLOW}.'],
  mimic: ['{K:DO} AS YOU DO.', '{K:GO} WHICHEVER WAY YOU GO.'],
  mirror: ['YOU GO LEFT, {K:GO} RIGHT.', '{K:DO} THE OPPOSITE OF WHAT YOU DO.'],
  circle: ['{K:GO} ROUND AND ROUND {W}.', '{K:CIRCLE} {W}.'],
  stalk: [
    '{K:MOVE} ONLY WHILE YOU LOOK AWAY.',
    '{K:CREEP} UP BEHIND YOU. TURN ROUND.',
  ],
  statue: ['{K:MOVE} ONLY WHEN YOU DO.', 'STAND STILL AND SO WILL {K}.'],
  echo: [
    '{K:GO} WHERE YOU WENT, A LITTLE LATER.',
    '{K:COME} THE WAY YOU CAME. DO NOT GO BACK.',
  ],
} as const satisfies Record<string, readonly string[]>;

export const LOSES: Record<Loss['when'], readonly string[]> = {
  fewer: [
    'WITH FEWER THAN {n} {K.units} YOU LOSE.',
    'NEVER BE DOWN TO FEWER THAN {n} {K.units}.',
  ],
  more: [
    'MORE THAN {n} {K.units} AND YOU LOSE.',
    'NEVER LET THERE BE MORE THAN {n} {K.units}.',
  ],
  empty: [
    'WHEN THE {meter} RUNS OUT, SO DO YOU.',
    'NO {meter}, NO {Y.one}.',
    'WATCH YOUR {meter}. IT RUNS OUT.',
  ],
  late: [
    '{at} CLOSES IN {n} SECONDS.',
    'YOU HAVE {n} SECONDS.',
    'THE BELL GOES IN {n} SECONDS.',
    'THE LAST BUS LEAVES IN {n} SECONDS.',
    'YOUR COIN IS GOOD FOR {n} SECONDS.',
  ],
};

/** What is past the edge. */
export const PAST_EDGE: Record<Exclude<Edges, 'wall'>, readonly string[]> = {
  wrap: [
    'LEAVE ON ONE SIDE, COME BACK ON THE OTHER.',
    'THERE IS NO EDGE. YOU ONLY COME BACK ROUND.',
  ],
  twist: ['LEAVE ON ONE SIDE, COME BACK UPSIDE DOWN.'],
  tube: ['OUT ON THE LEFT IS IN ON THE RIGHT.'],
  void: ['DO NOT FALL OFF THE EDGE.', 'THE FLOOR ENDS AT THE EDGE. SO DO YOU.'],
};

export const SAYS = {
  /** Somebody else's doing, where it is wanted and where it is not. */
  helps: ['{W:=do} {K}.', '{W:=do} {K}. LET {W.it}.'],
  hinders: [
    '{W:=do} {K}.',
    'MIND {W.the}. {W.they:=do} {K}.',
    '{W:=do} {K} IF YOU LET {W.it}.',
  ],
  yours: ['{do} {K} WITH {W}.', '{W:=do} {K}.'],
  carries: [
    'TOUCH {K.a} TO TAKE {K.same} WITH YOU.',
    '{K:COME} WITH YOU IF TOUCHED.',
  ],
  pushes: [
    'WALK INTO {K.a} TO PUSH {K.same}.',
    '{K} CAN BE PUSHED, NEVER PULLED.',
    'PUSH {K}. THERE IS NO PULLING.',
  ],
  bats: [
    'RUN INTO {K.a} TO SEND {K.same} FLYING.',
    'KNOCK {K} ABOUT. {K.they:GO} ON WITHOUT YOU.',
  ],
  leaves: ['YOU LEAVE {K} WHEREVER YOU GO.', '{K:LIE} WHEREVER YOU HAVE BEEN.'],
  encloses: [
    'FENCE OFF THE FLOOR WITH {W} TO GET {K.many}.',
    'RUN {W} FROM WALL TO WALL. WHAT IS CUT OFF IS YOURS.',
  ],
  undermines: [
    '{K:FALL} WHEN YOU DIG UNDER {K.it}.',
    'DIG UNDER {K.a} AND STAND WELL BACK.',
  ],
  slides: [
    'TIP THE FLOOR AND {K:SLIDE}.',
    '{K:SLIDE} WHICHEVER WAY THE FLOOR TIPS.',
  ],
  crashes: [
    'WHERE TWO {K.many} MEET, NEITHER IS LEFT.',
    'LET {K} RUN INTO EACH OTHER.',
  ],
  wrecks: ['WHERE TWO {K.many} MEET, THEY LEAVE {Q.a}.'],
  ousts: ['KNOCK {K} OFF THE EDGE.', 'OVER THE EDGE WITH {K.the}.'],
  ripens: [
    '{K.a:NEED} {n} SECONDS TO {do}.',
    'LEAVE {K.a} ALONE FOR {n} SECONDS TO {do}.',
  ],
  lapses: [
    '{n} SECONDS LATER {K.a:BE} {Q.a} AGAIN.',
    '{K.a:STAY} THAT WAY FOR {n} SECONDS. HURRY.',
  ],
  harms: ['{K} WILL {do} YOU.', 'ONE TOUCH AND {K} WILL {do} YOU.'],
  /** What the player has business with on some terms, and must not touch on others. */
  kills: ['OTHERWISE {K:BE} DEADLY.', 'ON ANY OTHER TERMS {K:KILL} YOU.'],
  killsAll: ['{K:MEAN} THE END OF YOU.', '{K:BE} DEADLY, GIVEN A CHANCE.'],
  costs: [
    'IF {W.a:REACH} {K.the} YOU LOSE A LIFE.',
    'KEEP {W} OFF {K.the}. IT COSTS A LIFE.',
  ],
  losesAll: [
    'LOSE {K.all} AND YOU LOSE.',
    'WHEN THE LAST {K.one} GOES, SO DO YOU.',
  ],
  bitesTail: [
    'DO NOT RUN INTO YOUR OWN TAIL.',
    'YOUR TAIL IS DEADLY, EVEN TO YOU.',
  ],
  growsTail: [
    'EVERY {K.one} MAKES YOUR TAIL LONGER.',
    'YOUR TAIL GROWS WITH EVERY {K.one}.',
  ],
  throws: ['{W:THROW} {K}.', '{K:COME} FLYING OUT OF {W}.'],
  multiplies: [
    '{K:MULTIPLY}.',
    '{K:MAKE} MORE {K.many}. DO NOT ASK HOW.',
    'THERE {K:BE} MORE BY THE MINUTE.',
  ],
  spreads: [
    '{K:SPREAD}.',
    '{K:GROW} IF YOU LET {K.it}.',
    '{K:SPREAD} WHILE YOU READ THIS.',
  ],
  gives: [
    '{K:GIVE} YOU {meter}.',
    'TOUCH {K.a} FOR MORE {meter}.',
    '{K:BE} GOOD FOR YOUR {meter}.',
  ],
  earns: ['EVERY {K.one} GONE IS MORE {meter}.', '{K:GIVE} YOU {meter}.'],
  scares: [
    'TOUCH {W.a} AND {K:RUN} FROM YOU.',
    'AFTER {W.a} EVEN {K:FEAR} YOU.',
  ],
  warps: [
    'STEP INTO {K.a} AND COME OUT ELSEWHERE.',
    '{K:SEND} YOU SOMEWHERE ELSE.',
  ],
  flips: ['TOUCH {K.a} AND UP IS DOWN.'],
  stuns: ['{W:STUN} {K}.', '{W:STOP} {K} IN {K.their} TRACKS.'],
  brings: [
    'FOR EVERY {W.one} GONE, {K.another:COME}.',
    'ONE {W.one} LESS, ONE {K.one} MORE.',
  ],
  breaks: ['{W:BREAK} INTO {K}.', '{K:HIDE} INSIDE {W}.'],
  scores: ['{K:BE} WORTH POINTS.', 'TOUCH {K.a} FOR A BONUS.'],
  timed: ['TIME MOVES ONLY WHEN YOU DO.', 'STAND STILL AND SO DOES TIME.'],
  closes: [
    'THE WALLS ARE CLOSING IN.',
    'THE ROOM GETS SMALLER. THIS IS NORMAL.',
  ],
  digs: ['YOU CAN DIG THROUGH {K}.', 'WALK INTO {K} TO DIG.'],
} as const satisfies Record<string, readonly string[]>;
