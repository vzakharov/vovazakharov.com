/** How a thing goes about, where the player has to know it. */
export const GOES = {
  chase: ['{K:RUN} AFTER {W}.', '{K:CHASE} {W}.', '{K:WANT} {W}. BADLY.'],
  /** After somebody only by turns, and off to one side of them in between. */
  waves: [
    '{K:KEEP} {K.their} DISTANCE. THEN {K.they:DO} NOT.',
    '{K:BIDE} {K.their} TIME. THEN {K.they:COME} FOR {W}.',
  ],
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
  rally: [
    '{K:KEEP} THE OTHER SIDE, AND WILL SEND {W} BACK.',
    '{K} ACROSS FROM YOU WILL SEND {W} BACK.',
  ],
  vie: ['{K:WANT} {W} AS WELL.', '{K:BE} AFTER {W}, THE SAME AS YOU.'],
} as const satisfies Record<string, readonly string[]>;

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
  /** What is done by a row that is full, and by one that is no more once it is. */
  fills: [
    'A FULL ROW OF {W} WILL {do} {K} THERE.',
    'FILL A ROW WITH {W} TO {do} {K} THERE.',
    'FILL A ROW, WALL TO WALL, TO {do} {K} THERE.',
  ],
  clears: [
    'A ROW OF {W} AND {K} WITH NO GAP IS GONE.',
    'FILL A ROW FROM WALL TO WALL AND IT IS GONE.',
  ],
  /** The same where a row goes round the middle. */
  rings: [
    'A FULL RING OF {W} WILL {do} {K} IN IT.',
    'RING THE MIDDLE WITH {W} TO {do} {K} THERE.',
    'RING THE MIDDLE, WITH NO GAP, TO {do} {K} THERE.',
  ],
  ringsGone: [
    'A RING OF {W} AND {K} WITH NO GAP IS GONE.',
    'FILL A RING RIGHT ROUND THE MIDDLE AND IT IS GONE.',
  ],
  lands: [
    'WHERE YOU LAND, YOU LEAVE {K}.',
    'WHERE YOU COME TO REST THERE WILL BE {K}.',
  ],
  heaps: [
    'PILE {K} UP TO THE TOP AND YOU LOSE A LIFE.',
    'NO ROOM AT THE TOP COSTS A LIFE.',
  ],
  /** The same where one comes in elsewhere than at the top. */
  blocks: [
    'PILE {K} UP TO WHERE YOU COME IN AND YOU LOSE A LIFE.',
    'NO ROOM TO COME IN COSTS A LIFE.',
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
  falls: ['{K:FALL} {way}.'],
  turns: [
    'EVERY {n} SECONDS THE ROOM TURNS ON ITS SIDE.',
    'EVERY {n} SECONDS ANOTHER WALL IS THE FLOOR.',
  ],
  turnsOver: ['EVERY {n} SECONDS UP AND DOWN CHANGE PLACES.'],
  topples: [
    'PUSH {K.a} OFF AN EDGE TO BRING IT DOWN.',
    '{K:FALL} WHEN YOU PUSH {K.it} OFF.',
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
    'GIVE {K.a} {n} SECONDS AND IT IS {Q.a}.',
    'IN {n} SECONDS {K.a:BE} {Q.a}.',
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
    'EVERY MINUTE BRINGS MORE {K.many}.',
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
  enters: [
    'THERE IS A WHOLE GAME INSIDE {K.every}.',
    'EACH {K.one} HAS A GAME IN IT. WIN THAT TO GET OUT.',
    'GO INTO {K.a} AND WIN WHAT IS IN THERE.',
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
  goesOn: [
    'THERE IS MORE OF IT THAN YOU SEE.',
    'IT GOES ON PAST THE EDGE OF THE SCREEN.',
    'THE SMALL MAP SHOWS ALL OF IT.',
  ],
  digs: ['YOU CAN DIG THROUGH {K}.', 'WALK INTO {K} TO DIG.'],
} as const satisfies Record<string, readonly string[]>;
