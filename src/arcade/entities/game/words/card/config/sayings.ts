import type {
  Aim,
  Control,
  Deed,
  Drive,
  Edges,
  Loss,
  Terms,
} from '../../../design';
import type { Figure } from '../../speech';

// Few words, and the same ones everywhere: who cannot read them may yet come to
// know them by the company they keep. In every pattern `K` is what it is about,
// `W` who does it, `Q` where, `do` the verb, `n` a number.

/** What a thing does to whatever it is the end of. */
export const HARMS: Record<Figure, string> = {
  person: 'CATCH',
  beast: 'EAT',
  bird: 'EAT',
  fish: 'EAT',
  insect: 'EAT',
  blob: 'SWALLOW',
  ghost: 'CATCH',
  skull: 'CATCH',
  robot: 'CRUSH',
  craft: 'CRUSH',
  wheel: 'CRUSH',
  ball: 'HIT',
  gem: 'HIT',
  star: 'HIT',
  flame: 'BURN',
  drop: 'DROWN',
  flower: 'SWALLOW',
  tree: 'CATCH',
  fruit: 'HIT',
  bone: 'HIT',
  key: 'HIT',
  lamp: 'BURN',
  bell: 'HIT',
  eye: 'CATCH',
  heart: 'CATCH',
  hand: 'CATCH',
  book: 'HIT',
  cup: 'SWALLOW',
  egg: 'HIT',
  crown: 'HIT',
  door: 'SWALLOW',
  house: 'SWALLOW',
  tower: 'CRUSH',
  pipe: 'SWALLOW',
  crate: 'CRUSH',
  stone: 'CRUSH',
  brick: 'CRUSH',
  grass: 'CATCH',
  water: 'DROWN',
  sand: 'SWALLOW',
  web: 'CATCH',
  cloud: 'SWALLOW',
  letter: 'HIT',
  mark: 'SWALLOW',
  tool: 'HIT',
  cloth: 'CATCH',
  cake: 'HIT',
  worm: 'EAT',
};

/** What the player does to a thing, by the terms it has to be done on. */
export const YOU_DO: Record<Terms, string> = {
  any: 'YOU {do} {K} BY TOUCH.',
  above: 'YOU {do} {K} FROM ABOVE.',
  dashing: 'YOU {do} {K} WHEN YOU DASH.',
  behind: 'YOU {do} {K} FROM BEHIND.',
  'same-hue': 'YOU {do} {K} OF YOUR COLOUR.',
  'other-hue': 'YOU {do} {K} OF THE OTHER COLOUR.',
};

/** When the round is won. */
export const WINS: Record<Aim['want'], string> = {
  none: 'WHEN {K.all:BE} GONE YOU WIN.',
  many: 'WHEN THERE ARE {n} {K.many} YOU WIN.',
  tally: 'WHEN {n} {K.many} ARE GONE YOU WIN.',
  last: 'WHEN {n} SECONDS ARE GONE YOU WIN.',
  band: 'WHEN THERE ARE {least} TO {most} {K.many} FOR {n} SECONDS YOU WIN.',
  cover: 'WHEN {n}% OF THE FLOOR IS {K.one} YOU WIN.',
  apart: 'WHEN {K.all:BE} LEFT AND {Q.all:BE} RIGHT YOU WIN.',
  together: 'WHEN {K.all:BE} TOGETHER YOU WIN.',
  joined: 'WHEN {W.many} JOIN {K.the} TO {Q.a} YOU WIN.',
  penned: 'WHEN {K.all:BE} SHUT IN YOU WIN.',
  order: 'WHEN {K.all:BE} TOUCHED IN ORDER YOU WIN.',
};

export const WINS_BY = {
  /** What is wanted gone has become something else. */
  turned: 'WHEN {K.all:BE} {do~ed} YOU WIN.',
  turnedSome: 'WHEN {n} {K.many} ARE {do~ed} YOU WIN.',
  covered: 'WHEN {W.many} ARE ON {K.all} YOU WIN.',
  there: 'WHEN {n} {K.many} ARE AT {Q.the} YOU WIN.',
  crashed: 'AFTER {n} CRASHES YOU WIN.',
  points: 'WHEN YOU HAVE {n} YOU WIN.',
  sorted: 'WHEN {n} {K.many} ARE AT {Q} OF THEIR COLOUR YOU WIN.',
} as const;

export const LOSES: Record<Loss['when'], string> = {
  fewer: 'WHEN THERE ARE UNDER {n} {K.many} YOU LOSE.',
  more: 'WHEN THERE ARE OVER {n} {K.many} YOU LOSE.',
  empty: 'WHEN {meter} IS GONE YOU LOSE.',
  late: 'WHEN {n} SECONDS ARE GONE YOU LOSE.',
};

export const LOSES_ALL = 'WHEN {K.all:BE} GONE YOU LOSE.';

/** How a thing goes about, where the player has to know it. */
export const GOES: Record<Drive['do'], string | null> = {
  still: null,
  drift: null,
  wander: null,
  patrol: null,
  chase: '{K:RUN} AFTER {W}.',
  flee: '{K:RUN} FROM {W}.',
  follow: '{K:GO} WHERE {W:BE}.',
  mimic: 'WHEN YOU GO LEFT {K:GO} LEFT.',
  circle: '{K:GO} ROUND {W}.',
  march: null,
  stream: null,
  stalk: '{K:COME} FROM BEHIND YOU.',
  statue: '{K:COME} WHEN YOU MOVE.',
  echo: '{K:GO} WHERE YOU WENT.',
};

export const GOES_OTHERWISE = 'WHEN YOU GO LEFT {K:GO} RIGHT.';

/** What the button does. */
export const PRESSED: Record<Deed['do'], string> = {
  shoot: 'THE BUTTON THROWS {K.a}.',
  lay: 'THE BUTTON PUTS DOWN {K.a}.',
  dash: 'THE BUTTON MAKES YOU DASH.',
  blink: 'THE BUTTON SENDS YOU {n} STEPS ON.',
  blast: 'THE BUTTON SENDS ALL AWAY FROM YOU.',
  call: 'THE BUTTON CALLS {K.the} TO YOU.',
  flip: 'THE BUTTON TURNS UP TO DOWN.',
  swap: 'THE BUTTON PUTS YOU WHERE {K.a:BE}.',
  hue: 'THE BUTTON TURNS YOUR COLOUR.',
  hush: 'THE BUTTON STOPS ALL BUT YOU.',
  build: 'THE BUTTON PUTS DOWN {K.a}, OR TAKES IT.',
  drop: 'THE BUTTON PUTS DOWN ALL YOU CARRY.',
};

/** What the stick does. */
export const PUSHED: Record<Control, string> = {
  walk: 'THE STICK MOVES YOU.',
  glide: 'THE STICK TURNS YOU. YOU NEVER STOP.',
  float: 'THE STICK MOVES YOU.',
  skid: 'THE STICK MOVES YOU. YOU STOP LATE.',
  ship: 'THE STICK TURNS YOU. UP MOVES YOU.',
  run: 'THE STICK MOVES YOU. UP IS A JUMP.',
  flap: 'THE STICK MOVES YOU. UP, UP, UP.',
  rail: 'THE STICK MOVES YOU LEFT AND RIGHT.',
  rim: 'THE STICK MOVES YOU ALONG THE EDGE.',
  swing: 'YOU GO ROUND {K}. THE BUTTON LETS GO.',
  turret: 'THE STICK TURNS YOU.',
  tilt: 'THE STICK TILTS THE FLOOR.',
  hand: 'THE STICK MOVES YOU OVER ALL.',
};

export const EDGED: Record<Edges, string | null> = {
  wall: null,
  wrap: 'EVERY EDGE GOES TO THE OTHER EDGE.',
  twist: 'EVERY EDGE GOES TO THE OTHER EDGE, UP TO DOWN.',
  tube: 'LEFT GOES TO RIGHT.',
  void: 'THE EDGE KILLS YOU.',
};

export const SAYS = {
  does: '{W:=do} {K}.',
  carries: 'YOU CARRY {K} BY TOUCH.',
  pushes: 'YOU PUSH {K} BY TOUCH.',
  leaves: 'YOU LEAVE {K} WHERE YOU GO.',
  encloses: 'ALL THAT {W:SHUT} IN IS {K.one}.',
  undermines: '{K:FALL} WHEN YOU DIG UNDER {K.it}.',
  slides: 'THE STICK TILTS THE FLOOR UNDER {K.the}.',
  crashes: '{K:CRASH} INTO {K}.',
  wrecks: '{K:CRASH} INTO {K} AND LEAVE {Q}.',
  ousts: 'YOU SEND {K} OVER THE EDGE.',
  ripens: 'IN {n} SECONDS {K:=do}.',
  kills: '{K:KILL} YOU.',
  costs: 'WHEN {W.a:MEET} {K.the} YOU LOSE A LIFE.',
  bitesTail: 'YOUR TAIL KILLS YOU.',
  growsTail: 'YOUR TAIL GROWS WITH EVERY {K.one}.',
  throws: '{W:THROW} {K}.',
  multiplies: '{K:MAKE} MORE {K.many}.',
  spreads: '{K:GROW}.',
  gives: '{K:GIVE} YOU {meter}.',
  scares: 'AFTER {W.a} {K:RUN} FROM YOU.',
  warps: '{K:SEND} YOU SOMEWHERE ELSE.',
  flips: '{K:TURN} UP TO DOWN.',
  stuns: '{W:STOP} {K}.',
  brings: 'FOR EVERY {W.one} THERE IS {K.another}.',
  breaks: '{W:BREAK} INTO {K}.',
  scores: '{K:GIVE} YOU POINTS.',
  yours: 'TIME GOES WHEN YOU GO.',
  closes: 'THE WALLS COME AFTER YOU.',
  digs: 'YOU DIG {K} BY TOUCH.',
} as const;
