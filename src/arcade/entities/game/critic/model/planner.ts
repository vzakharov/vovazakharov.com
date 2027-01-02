import { chanceAt } from '@/dice/shared/roll';

import { PAD } from '@/arcade/shared/pad';
import type { Stepped } from '@/arcade/shared/steps';

import { type Control, type Design, isFaller } from '../../design';
import {
  BEAT,
  blankWorld,
  copyWorld,
  foresee,
  type Game,
  holdsOf,
  isUnderWay,
  STICKS,
  type Tell,
  TELL_NOBODY,
  tick,
  type World,
  worthOf,
} from '../../engine';

/** How whoever plays by looking ahead does it: how far, and how well. */
export type Hand = {
  /** How many moves ahead it looks. */
  sight: number;
  /** How many ways of going on it weighs at each. */
  tries: number;
  /** The share of its moves that slip into any other. */
  slips: number;
  /** Whether it goes by where things were a move ago, and by no luck but its own guess. */
  isHuman: boolean;
};

/** Plays about as well as a game can be played. */
export const MASTER: Hand = { sight: 10, tries: 12, slips: 0, isHuman: false };

/** Plays like someone on their first coin. */
export const NOVICE: Hand = { sight: 6, tries: 6, slips: 0.1, isHuman: true };

/** How many ticks a move is held for. */
export const moveOf = ({ laws }: Design): number =>
  laws.time === 'beat' ? BEAT : 6;

const SQUARE = [0, PAD.right, PAD.down, PAD.left, PAD.up];
const ACROSS = [0, PAD.left, PAD.right];
const LEAPING = [...ACROSS, PAD.up, PAD.up | PAD.left, PAD.up | PAD.right];

/** The ways a stick is worth holding under each control. */
const HELD: Record<Control, readonly number[]> = {
  walk: SQUARE,
  glide: SQUARE,
  float: STICKS,
  skid: STICKS,
  ship: LEAPING,
  car: LEAPING,
  run: LEAPING,
  flap: LEAPING,
  rail: ACROSS,
  rim: SQUARE,
  swing: [0],
  turret: ACROSS,
  tilt: STICKS,
  hand: STICKS,
  drop: SQUARE,
};

/** A move out of all there are: a way to hold the stick, and now and then the button. */
function anyMove(design: Design, chance: () => number): number {
  const { control, deed, laws } = design;
  // Where the ground is not always below, along it is not always across.
  const isAslant = isFaller(control) && laws.pull !== 'down';
  const sticks = isAslant && control !== 'drop' ? STICKS : HELD[control];
  const stick = sticks[Math.floor(chance() * sticks.length)] ?? 0;
  const isUseful = deed !== null || control === 'swing';
  return isUseful && chance() < 0.4 ? stick | PAD.button : stick;
}

/** Moves that turn a falling piece so far, take it so far across, and let it fall. */
function steeredFall(
  world: World,
  sight: number,
  chance: () => number,
): number[] {
  const { on, turn, across } = holdsOf(world);
  const turns = Math.floor(chance() * 4);
  const steps = Math.floor(chance() * sight);
  const side = chance() < 0.5 ? across[0] : across[1];
  const isHurried = chance() < 0.3;
  return Array.from({ length: sight }, (_, at) => {
    // A turn is a push, and the next one has to be a push of its own.
    if (at < turns * 2) return at % 2 === 0 ? turn : 0;
    if (at < turns * 2 + steps) return side;
    return isHurried ? on : 0;
  });
}

/** Whether what does the work goes its own way, and so answers a move only much later. */
const hasBall = ({ kinds }: Design): boolean =>
  kinds.some(
    (kind) =>
      kind.form === 'body' &&
      ((kind.role === 'tool' && kind.drive.do === 'drift') ||
        kind.drive.do === 'rally'),
  );

/** Whoever plays: says what to hold for the next move. */
export type Player = (world: World) => number;

/** Draws of its own for a player, that are the same for the same `seed`. */
function drawsOf(seed: number): () => number {
  let nth = 0;
  return () => {
    nth += 1;
    return chanceAt(seed, nth);
  };
}

/** Moves without a thought, each of them held for a while. */
export function flailing(design: Design, seed: number): Player {
  const chance = drawsOf(seed);
  let now = 0;
  return () => {
    if (chance() < 0.4) now = anyMove(design, chance);
    return now;
  };
}

/**
 * Plays by looking ahead: before every move it goes on a while in its head in
 * several ways, most of them its last plan somewhat changed, and makes the
 * first move of the best.
 */
export function planning(game: Game, hand: Hand, seed: number): Player {
  const { design } = game;
  const { tries, slips, isHuman } = hand;
  const sight = hand.sight * (hasBall(design) ? 2 : 1);
  const move = moveOf(design);
  const chance = drawsOf(seed);
  const [start, ahead] = [blankWorld(), blankWorld()];
  let plan = Array.from({ length: sight }, () => anyMove(design, chance));
  let made = 0;

  const altered = (kind: number): number[] => {
    if (kind === 0) return plan;
    if (design.control === 'drop' && kind % 2 === 1) {
      return steeredFall(start, sight, chance);
    }
    const next = [...plan];
    // Now a change from some move on, now of a single one, now all of it.
    const from = kind % 3 === 0 ? 0 : Math.floor(chance() * sight);
    const to = kind % 3 === 1 ? Math.min(sight, from + 1) : sight;
    let one = anyMove(design, chance);
    for (let at = from; at < to; at += 1) {
      if (chance() < 0.35) one = anyMove(design, chance);
      next[at] = one;
    }
    return next;
  };

  const worthOfPlan = (moves: readonly number[]): number => {
    copyWorld(start, ahead);
    for (const input of moves) {
      for (let t = 0; t < move; t += 1) tick(game, ahead, input, TELL_NOBODY);
    }
    return worthOf(game, ahead, start);
  };

  return (world) => {
    copyWorld(world, start);
    if (isHuman) {
      foresee(start, Math.floor(chance() * 1e9));
      // By the time it has made up its mind, this much has gone by.
      for (let t = 0; t < move; t += 1) tick(game, start, made, TELL_NOBODY);
    }
    let best = plan;
    let most = Number.NEGATIVE_INFINITY;
    for (let kind = 0; kind < tries; kind += 1) {
      const moves = altered(kind);
      const worth = worthOfPlan(moves);
      if (worth > most) [most, best] = [worth, moves];
    }
    const first = best[0] ?? 0;
    plan = [...best.slice(1), best.at(-1) ?? 0];
    const next = isHuman ? made : first;
    made = chance() < slips ? anyMove(design, chance) : first;
    return next;
  };
}

/**
 * Has `player` play `world` on for up to `limit` ticks, or until the round is
 * over, a move to a step; comes to the moves it made, each as long as `moveOf`
 * has it.
 */
export function* playOn(
  game: Game,
  world: World,
  player: Player,
  limit: number,
  tell: Tell = TELL_NOBODY,
): Stepped<number[]> {
  const move = moveOf(game.design);
  const moves: number[] = [];
  for (let gone = 0; gone < limit && isUnderWay(world); gone += move) {
    const input = player(world);
    moves.push(input);
    for (let t = 0; t < move; t += 1) tick(game, world, input, tell);
    yield;
  }
  return moves;
}
