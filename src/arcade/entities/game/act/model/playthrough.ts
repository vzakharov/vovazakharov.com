import { pick } from '@/kernel/shared/lib/collections';

import { TICKS, YOU } from '../../design';
import type { Tell } from '../../engine';
import { type Briefing, briefingOf } from './briefing';
import { type Passage, passageFrom, PASSING } from './passage';
import {
  type Going,
  runOf,
  type Staged,
  type Ticking,
  type WithLuck,
} from './run';
import type { WithActs } from './script';

/** Ticks a board is held between an act's end and what follows it. */
const HELD = 2.4 * TICKS;

/** Ticks the last board stays before the machine is anybody's again. */
const PARTING = 4 * TICKS;

/** What a play is made of: the game's acts, and what its luck is thrown from. */
export type Coin<Act> = WithLuck &
  WithActs<Act> & {
    /** Has each game told of before it is played, for somebody who presses buttons. */
    hasCards?: boolean;
  };

export type CanEnd = { isOver: () => boolean };

export type Ticks = {
  /** How many ticks have been run. */
  ticks: () => number;
};

/**
 * How far a play has come, and whether it goes on, being over once whoever
 * played has had time to see that it is lost.
 */
export type Lasting = Going & CanEnd & Ticks;

/**
 * One person's play from the coin to the last life, with all there is between
 * its games: what is told of them, the pauses, the ways in and out of doors. The
 * same coin and the same input at each tick are the same play, on any machine.
 */
export type Playthrough<Act> = Ticking<Act> &
  Lasting & {
    /** What is told of the game that is on before it goes on. */
    notice: Briefing<Act>['up'];
    /** The way in or out the player is on; null for none. All stands still for it. */
    passage: () => Readonly<Passage<Act>> | null;
  };

export function playthroughOf<Act extends Staged<Act>>({
  acts,
  seed,
  hasCards = false,
}: Coin<Act>): Playthrough<Act> {
  const run = runOf(acts, seed);
  const briefing = hasCards ? briefingOf<Act>() : null;
  briefing?.turnTo(run.now());
  let ticks = 0;
  /** Ticks since the act that is on ended. */
  let over = 0;
  let passage: Passage<Act> | null = null;

  /** Runs the game a tick on, or, where its act is over, waits and goes on from there. */
  const goOn = (input: number, tell: Tell): void => {
    if (run.standing().status === 'playing') {
      run.tick(input, tell);
      over = 0;
      return;
    }
    over += 1;
    if (over < HELD || !run.goOn(tell)) return;
    over = 0;
  };

  return {
    ...pick(run, 'now', 'standing', 'isLost'),
    tick: (input, tell) => {
      ticks += 1;
      if (passage !== null) {
        passage.ticks += 1;
        if (passage.ticks < PASSING) return;
        passage = null;
        briefing?.turnTo(run.now());
        return;
      }
      const given = briefing === null ? input : briefing.pass(input);
      if (given === null) return;
      const before = run.now();
      goOn(given, tell);
      const now = run.now();
      if (now === before) return;
      passage = passageFrom(before, now);
      if (passage === null) briefing?.turnTo(now);
      else if (passage.way === 'out')
        tell('leave', YOU, passage.door.x, passage.door.y);
    },
    ticks: () => ticks,
    notice: () => briefing?.up() ?? null,
    passage: () => passage,
    isOver: () => over >= PARTING && run.isLost(),
  };
}
