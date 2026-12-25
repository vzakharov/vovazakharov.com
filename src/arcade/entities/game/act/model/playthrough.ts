import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded } from '@/kernel/shared/typings';

import { TICKS } from '../../design';
import { type Briefing, briefingOf } from './briefing';
import { type Going, runOf, type Staged, type Ticking } from './run';
import type { WithActs } from './script';

/** Ticks a board is held between an act's end and what follows it. */
const HELD = 2.4 * TICKS;

/** Ticks the last board stays before the machine is anybody's again. */
const PARTING = 4 * TICKS;

/** What a play is made of: the game's acts, and the seed its luck is thrown from. */
export type Coin<Act> = Seeded &
  WithActs<Act> & {
    /** Has every door open on the game the critic played, for its moves to fit. */
    areDoorsAlike?: boolean;
    /** Has each game's card stand before it, for somebody who presses buttons. */
    hasCards?: boolean;
  };

export type CanEnd = { isOver: () => boolean };

/**
 * How far a play has come, and whether it goes on, being over once whoever
 * played has had time to see that it is lost.
 */
export type Lasting = Going &
  CanEnd & {
    /** How many ticks have been run. */
    ticks: () => number;
  };

/**
 * One person's play from the coin to the last life, its cards and the pauses
 * between its games included. The same coin and the same input at each tick
 * are the same play, on any machine.
 */
export type Playthrough<Act> = Ticking<Act> &
  Lasting & {
    /** How many ticks the card of the game that is on has been up; null for none. */
    cardFor: Briefing<Act>['upFor'];
  };

export function playthroughOf<Act extends Staged<Act>>({
  acts,
  seed,
  areDoorsAlike = false,
  hasCards = false,
}: Coin<Act>): Playthrough<Act> {
  const run = runOf(acts, seed, areDoorsAlike ? 0 : undefined);
  const briefing = hasCards ? briefingOf<Act>() : null;
  briefing?.turnTo(run.now().act);
  let ticks = 0;
  /** Ticks since the act that is on ended. */
  let over = 0;

  return {
    ...pick(run, 'now', 'standing', 'isLost'),
    tick: (input, tell) => {
      ticks += 1;
      const given = briefing === null ? input : briefing.pass(input);
      if (given === null) return;
      if (run.standing().status === 'playing') {
        run.tick(given, tell);
        over = 0;
      } else {
        over += 1;
        if (over < HELD || !run.goOn(tell)) return;
        over = 0;
      }
      briefing?.turnTo(run.now().act);
    },
    ticks: () => ticks,
    cardFor: () => briefing?.upFor() ?? null,
    isOver: () => over >= PARTING && run.isLost(),
  };
}
