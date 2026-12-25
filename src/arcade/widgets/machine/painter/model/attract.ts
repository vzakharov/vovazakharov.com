import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import { ranked, type Row } from '@/arcade/shared/scores';
import {
  CRITIC_SEED,
  everyAct,
  readScript,
  TICKS,
} from '@/arcade/entities/game';
import { PAGE_STANDS } from '@/arcade/features/picture';

import { type Moment, msOf, type Scored } from '../../asks';
import type { Cast, Held } from '../../holding';
import { expertsHands, type Session, sessionOf } from '../../play';
import { kinLine } from '../lib/kin-line';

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

/** The table of a machine: nothing until somebody has scored there. */
const tableOf = ({ recorded, best }: Scored): Row[] =>
  ranked([
    ...recorded,
    ...(best === null || best === 0 ? [] : [{ who: 'YOU', score: best }]),
  ]);

/** One time round, about one act: how long those parts of it last that no other's do alike. */
type Turn = { act: Cast; card: number; demo: number };

const lengthOf = ({ card, demo }: Turn): number => TITLE + card + demo + SCORES;

function turnOf({ verdicts }: Held, act: Cast): Turn {
  const verdict = verdicts.get(act);
  const round = (verdict?.best.ticks ?? 0) / TICKS + PARTING;
  const demo = verdict === undefined ? 0 : Math.min(DEMO, round);
  const card = Math.max(READING, act.picture.cardPages * PAGE_STANDS);
  return { act, card, demo };
}

/**
 * What a machine shows while nobody plays, as a function of the clock alone:
 * its name, how it is played, the expert at it, and the best scores by turns;
 * where it has several acts, another of them each time round.
 */
export function attracting(held: Held): Attract {
  const { text, picture, acts, kin } = held;
  const turns = everyAct(acts).map((act) => turnOf(held, act));
  const cycle = turns.reduce((sum, turn) => sum + lengthOf(turn), 0);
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
        won: ({ words }) => words.victory,
        lost: ({ words }) => words.defeat,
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
      const length = lengthOf(turn);
      if (seconds < length) return { turn, seconds };
      seconds -= length;
    }
    return { turn: turns.at(-1), seconds: 0 };
  };

  const paint: Attract['paint'] = (moment, scored, glass) => {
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
    const scores = tableOf(scored);
    // On its own clock, for a table of several pages to begin with the first.
    const since = later - card - demo;
    picture.paint({ show: 'scores', scores, seconds: since }, glass);
  };

  return { paint };
}
