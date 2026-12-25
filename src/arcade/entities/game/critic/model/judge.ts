import type { WithScore } from '@/arcade/shared/scores';

import { type Design, TICKS } from '../../design';
import {
  begin,
  type Game,
  gameOf,
  PAD,
  standingOf,
  type World,
} from '../../engine';
import {
  flailing,
  MASTER,
  NOVICE,
  planning,
  type Player,
  playOn,
} from './planner';

/** What a game is turned down for. */
export const FAULTS = [
  /** Won with the hands in the lap. */
  'idle',
  /** Won by holding one thing down. */
  'stuck',
  /** Won by anybody who shakes the stick. */
  'luck',
  /** Not to be won even by one who sees what is coming. */
  'hopeless',
  /** Over before anybody knows what it was. */
  'short',
] as const;
export type Fault = (typeof FAULTS)[number];

/** A round as somebody played it. */
export type Showing = WithScore & {
  isWon: boolean;
  ticks: number;
  lives: number;
};

export type Verdict = {
  /** Null where the game holds. */
  fault: Fault | null;
  /** The best player's round, move by move, from `seed`. */
  moves: readonly number[];
  best: Showing;
  /** How many of `NOVICES` rounds a beginner wins. */
  novices: number;
};

/** What it comes to for a game of several acts: the first fault in any, and as few beginners as win the hardest. */
export function verdictOn(verdicts: readonly Verdict[]): Verdict {
  const [first] = verdicts;
  if (first === undefined) throw new Error('A verdict on nothing');
  return {
    ...first,
    fault: verdicts.find(({ fault }) => fault !== null)?.fault ?? null,
    novices: Math.min(...verdicts.map(({ novices }) => novices)),
  };
}

/** The seed the critic plays from, which its best play is shown again from. */
export const CRITIC_SEED = 11;

/** How long a round is watched at most, whatever it says itself. */
const LONGEST = 130 * TICKS;

/** The shortest round that is a game: whoever sees what is coming is quick. */
export const SHORTEST = 4 * TICKS;

/** How many rounds a beginner is given to show how hard it is. */
export const NOVICES = 4;

const FLAILS = 3;

const shown = (game: Game, world: World): Showing => {
  const { status, tick, lives, score } = standingOf(game, world);
  return { isWon: status === 'won', ticks: tick, lives, score };
};

function show(game: Game, seed: number, player: Player): Showing {
  const world = begin(game, seed);
  playOn(game, world, player, LONGEST);
  return shown(game, world);
}

/** What anybody's hands might hold down and forget. */
const held = ({ deed }: Design): number[] => {
  const sticks = [PAD.left, PAD.right, PAD.up, PAD.down];
  return deed === null ? sticks : sticks.map((stick) => stick | PAD.button);
};

/** What is wrong with a game that takes no thought to see; null where nothing is. */
function dullness(game: Game, seed: number): Fault | null {
  if (show(game, seed, () => 0).isWon) return 'idle';
  const { design } = game;
  if (held(design).some((input) => show(game, seed, () => input).isWon)) {
    return 'stuck';
  }
  const flails = Array.from({ length: FLAILS }, (_, nth) =>
    show(game, seed + nth, flailing(design, seed + nth)),
  );
  if (flails.filter(({ isWon }) => isWon).length > 1) return 'luck';
  return null;
}

/** Plays `design` as an idler, a masher, a beginner and a master, and says whether it is a game. */
export function judge(design: Design, seed: number): Verdict {
  const game = gameOf(design);
  const none: Showing = { isWon: false, ticks: 0, lives: 0, score: 0 };
  const dull = dullness(game, seed);
  if (dull !== null) return { fault: dull, moves: [], best: none, novices: 0 };
  const world = begin(game, seed);
  const moves = playOn(game, world, planning(game, MASTER, seed), LONGEST);
  const best = shown(game, world);
  if (!best.isWon) return { fault: 'hopeless', moves, best, novices: 0 };
  if (best.ticks < SHORTEST) return { fault: 'short', moves, best, novices: 0 };
  let novices = 0;
  for (let nth = 0; nth < NOVICES; nth += 1) {
    const by = planning(game, NOVICE, seed + nth);
    if (show(game, seed + 1 + nth, by).isWon) novices += 1;
  }
  return { fault: null, moves, best, novices };
}
