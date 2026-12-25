import type { Control, Deed, Faller, Terms } from '../../../design';

/** What the stick does. */
export const PUSHED: Record<Control, readonly string[]> = {
  walk: ['THE STICK MOVES YOU.', 'STEER WITH THE STICK.'],
  glide: [
    'YOU CANNOT STOP. YOU CAN ONLY TURN.',
    'THE STICK TURNS YOU. ON YOU GO.',
  ],
  float: ['THE STICK MOVES YOU. GENTLY.', 'YOU FLOAT. THE STICK HELPS.'],
  skid: [
    'THE FLOOR IS SLIPPERY. STOP IN GOOD TIME.',
    'YOU STOP LATER THAN YOU THINK.',
  ],
  ship: [
    'THE STICK TURNS YOU. UP IS FULL AHEAD.',
    'TURN LEFT AND RIGHT. PUSH UP TO GO.',
  ],
  car: [
    'UP IS GO, DOWN IS STOP. LEFT AND RIGHT STEER.',
    'PUSH UP TO DRIVE. STEER LEFT AND RIGHT.',
  ],
  run: ['PUSH UP TO JUMP.', 'LEFT, RIGHT, AND UP TO JUMP.'],
  flap: [
    'PUSH UP, AND UP AGAIN, TO FLY.',
    'UP IS ONE FLAP. YOU WILL NEED MORE.',
  ],
  rail: [
    'LEFT AND RIGHT IS ALL YOU HAVE.',
    'YOU GO LEFT. YOU GO RIGHT. THAT IS ALL.',
  ],
  rim: ['YOU RUN ROUND THE EDGE.', 'THE STICK TAKES YOU ROUND THE EDGE.'],
  swing: [
    'YOU SWING FROM {K}. THE BUTTON LETS GO.',
    'HOLD THE BUTTON TO FLY FROM {K.one} TO {K.one}.',
  ],
  turret: ['YOU CANNOT MOVE. YOU CAN TURN.', 'THE STICK TURNS YOU. NO MORE.'],
  tilt: [
    'THE STICK TILTS THE WHOLE FLOOR.',
    'YOU MOVE THE FLOOR. THE FLOOR MOVES YOU.',
  ],
  hand: ['YOU FLOAT ABOVE IT ALL.', 'THE STICK MOVES YOU OVER EVERYTHING.'],
  drop: [
    'STEER AS YOU FALL. UP TURNS YOU. DOWN IS FASTER.',
    'YOU FALL. UP TURNS YOU ROUND. DOWN GETS IT OVER WITH.',
  ],
};

/** What the stick does for whoever falls some other way than straight down. */
export const PUSHED_ASLOPE: Record<Faller, readonly string[]> = {
  run: ['YOU FALL {way}. PUSH AWAY FROM THE GROUND TO JUMP.'],
  flap: ['YOU FALL {way}. PUSH AWAY FROM THE GROUND TO FLAP.'],
  drop: ['YOU FALL {way}. PUSH BACK TO TURN, ON TO GO FASTER.'],
};

/** What the button does. */
export const PRESSED: Record<Deed['do'], readonly string[]> = {
  shoot: [
    'THE BUTTON THROWS {K.a}.',
    'PRESS THE BUTTON TO THROW {K.a}.',
    'THE BUTTON SENDS {K.a} FLYING.',
  ],
  lay: [
    'THE BUTTON PUTS DOWN {K.a}.',
    'PRESS THE BUTTON TO LEAVE {K.a}.',
    'PRESS THE BUTTON TO PUT DOWN {K.a}.',
  ],
  dash: ['THE BUTTON MAKES YOU DASH.', 'PRESS THE BUTTON AND RUN FOR IT.'],
  blink: [
    'THE BUTTON PUTS YOU {n} STEPS FURTHER ON.',
    'PRESS THE BUTTON TO BE {n} STEPS AWAY.',
  ],
  blast: [
    'THE BUTTON BLOWS EVERYBODY AWAY.',
    'PRESS THE BUTTON AND BACK THEY ALL GO.',
  ],
  call: [
    'THE BUTTON CALLS {K.the} TO YOU.',
    'PRESS THE BUTTON TO WHISTLE FOR {K.the}.',
  ],
  flip: [
    'THE BUTTON TURNS THE ROOM UPSIDE DOWN.',
    'PRESS THE BUTTON TO FALL UP.',
  ],
  swap: [
    'THE BUTTON PUTS YOU WHERE {K.a:BE}.',
    'PRESS THE BUTTON TO TRADE PLACES WITH {K.a}.',
  ],
  hue: [
    'THE BUTTON CHANGES YOUR COLOUR.',
    'PRESS THE BUTTON FOR YOUR OTHER COLOUR.',
  ],
  hush: [
    'HOLD THE BUTTON AND ALL BUT YOU STAND STILL.',
    'HOLD THE BUTTON TO STOP TIME.',
  ],
  build: [
    'THE BUTTON PUTS UP {K.a}, OR TAKES {K.same} DOWN.',
    'PRESS TO PUT UP {K.a}. PRESS AGAIN TO REGRET IT.',
    'PRESS THE BUTTON TO PUT UP {K.a}, OR TO THINK AGAIN.',
  ],
  drop: [
    'THE BUTTON PUTS DOWN ALL YOU CARRY.',
    'PRESS THE BUTTON TO LET GO OF IT ALL.',
  ],
};

/** What the player does to a thing, by the terms it has to be done on. */
export const YOU_DO: Record<Exclude<Terms, 'row'>, readonly string[]> = {
  any: ['TOUCH {K.a} TO {do} {K.same}.', 'RUN INTO {K.a} TO {do} {K.same}.'],
  above: [
    'LAND ON {K.a} TO {do} {K.same}.',
    '{do} {K} FROM ABOVE. ONLY FROM ABOVE.',
  ],
  dashing: [
    'DASH INTO {K.a} TO {do} {K.same}.',
    'TO {do} {K.a}, HIT {K.same} AT A RUN.',
  ],
  behind: [
    'CREEP UP BEHIND {K.a} TO {do} {K.same}.',
    '{do} {K} FROM BEHIND. IT IS NOT RUDE.',
  ],
  'same-hue': [
    'YOU CAN ONLY {do} {K} OF YOUR OWN COLOUR.',
    'TO {do} {K.a}, WEAR {K.their} COLOUR.',
  ],
  'other-hue': [
    'YOU CAN ONLY {do} {K} OF THE OTHER COLOUR.',
    'TO {do} {K.a}, DO NOT WEAR {K.their} COLOUR.',
  ],
};
