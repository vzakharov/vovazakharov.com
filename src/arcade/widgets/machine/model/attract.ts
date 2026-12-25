import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import {
  CRITIC_SEED,
  everyAct,
  readScript,
  TICKS,
} from '@/arcade/entities/game';
import { PAGE_STANDS } from '@/arcade/features/picture';

import { kinLine } from '../lib/kin-line';
import { expertsHands } from './experts-hands';
import type { Held } from './held';
import type { Cast } from './holding';
import { type Moment, msOf } from './moment';
import type { Scored } from './paint-asks';
import { type Session, sessionOf } from './session';
import { scoresOf } from './table';

/** Seconds each part of what a machine shows by itself lasts. */
const TITLE = 8;
const SCORES = 6;

/** The least seconds a card is up, however few pages it has. */
const READING = 9;

/** The most seconds of the expert's play that whoever passes is shown. */
const DEMO = 24;

/** How long the glass is held once the expert's round is over: less than a session waits to go on. */
const PARTING = 2;

/** What a machine shows while nobody plays, over and over. */
export type Attract = {
  paint: (moment: Moment, scored: Scored, glass: Glass) => void;
};

/** One time round, about one act: how long each part of it lasts, and all of it. */
type Turn = { act: Cast; card: number; demo: number; lasts: number };

function turnOf({ verdicts }: Held, act: Cast): Turn {
  const verdict = verdicts.get(act);
  const round = (verdict?.best.ticks ?? 0) / TICKS + PARTING;
  const demo = verdict === undefined ? 0 : Math.min(DEMO, round);
  const card = Math.max(READING, act.picture.cardPages * PAGE_STANDS);
  return { act, card, demo, lasts: TITLE + card + demo + SCORES };
}

/**
 * What a machine shows while nobody plays, as a function of the clock alone:
 * its name, how it is played, the expert at it, and the best scores by turns;
 * where it has several acts, another of them each time round.
 */
export function attracting(held: Held): Attract {
  const { text, picture, acts, kin } = held;
  const turns = everyAct(acts).map((act) => turnOf(held, act));
  const cycle = turns.reduce((sum, { lasts }) => sum + lasts, 0);
  // Machines in a row do not all say the same at once.
  const { number } = readScript(text);
  const ahead = rollsOf(number).share('ahead') * cycle;
  const hands = expertsHands(held);
  const demoOf = (act: Cast): Session<Cast> =>
    sessionOf({
      acts: [act],
      voiceOf: () => null,
      seed: CRITIC_SEED,
      areDoorsAlike: true,
      says: {
        won: ({ words }) => words.won,
        lost: ({ words }) => words.lost,
      },
    });
  let playing: { act: Cast; session: Session<Cast> } | null = null;

  const paintDemo = (act: Cast, at: number, glass: Glass): void => {
    // The expert plays every time alike, so an earlier time round goes on as well.
    if (playing?.act !== act || playing.session.ticks() > at * TICKS) {
      playing = { act, session: demoOf(act) };
    }
    playing.session.reach(at, hands);
    playing.session.paint(glass);
  };

  /** The turn that is on at `moment`, and how many seconds into it that is. */
  const turnAt = (
    moment: Moment,
  ): { turn: Turn | undefined; seconds: number } => {
    const begun = 'epochMs' in moment ? ahead : 0;
    let seconds = (msOf(moment) / 1000 + begun) % cycle;
    for (const turn of turns) {
      if (seconds < turn.lasts) return { turn, seconds };
      seconds -= turn.lasts;
    }
    return { turn: turns.at(-1), seconds: 0 };
  };

  const paint: Attract['paint'] = (moment, { recorded, best }, glass) => {
    const { turn, seconds } = turnAt(moment);
    if (turn === undefined) return;
    const { act, card, demo } = turn;
    if (seconds < TITLE) {
      picture.paint({ show: 'title', prompt: 'PRESS BUTTON', seconds }, glass);
      return;
    }
    const later = seconds - TITLE;
    if (later < card) {
      const foot = kinLine(kin);
      act.picture.paint({ show: 'card', foot, seconds: later }, glass);
      return;
    }
    if (later < card + demo) {
      paintDemo(act, later - card, glass);
      return;
    }
    const scores = scoresOf(held, recorded, best);
    picture.paint({ show: 'scores', scores, seconds: later }, glass);
  };

  return { paint };
}
