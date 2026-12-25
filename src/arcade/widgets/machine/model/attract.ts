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
import type { Cast } from './holding';
import type { Held } from './machine';
import { type Session, sessionOf } from './session';

/** Seconds each part of what a machine shows by itself lasts. */
const TITLE = 8;
const SCORES = 6;

/** The least seconds a card is up, however few pages it has. */
const READING = 9;

/** The most seconds of the expert's play that whoever passes is shown. */
const DEMO = 24;

/** How long the glass is held once the expert's round is over: less than a session waits to go on. */
const PARTING = 2;

/** How far a clock may leap, in seconds, before the play is wound there from its beginning. */
const LEAP = 1;

/** How many scores the table has. */
const LISTED = 8;

const INITIALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.!';

/** The best a machine has seen, by people nobody has met, and `best`, whoever is asking's own. */
function tableOf({ text }: Held, best: number | null) {
  const rolls = rollsOf(readScript(text).number).under('scores');
  let score = rolls.whole('top', 40, 990) * 100;
  const theirs = Array.from({ length: LISTED }, (_, nth) => {
    const own = rolls.under(String(nth));
    const who = ['a', 'b', 'c']
      .map((at) => INITIALS[own.whole(at, 0, INITIALS.length - 1)])
      .join('');
    const row = { who, score };
    score = Math.floor((score * (0.62 + 0.3 * own.share('less'))) / 10) * 10;
    return row;
  });
  const all = best === null ? theirs : [...theirs, { who: 'YOU', score: best }];
  return all.toSorted((one, other) => other.score - one.score).slice(0, LISTED);
}

/** What a machine shows while nobody plays, over and over. */
export type Attract = {
  paint: (seconds: number, glass: Glass) => void;
  /** When the turn that is on at `seconds` began, its title first. */
  turnedAt: (seconds: number) => number;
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
export function attracting(held: Held, bestOf: () => number | null): Attract {
  const { text, picture, acts, kin } = held;
  const turns = everyAct(acts).map((act) => turnOf(held, act));
  const cycle = turns.reduce((sum, { lasts }) => sum + lasts, 0);
  // Machines in a row do not all say the same at once.
  const { number } = readScript(text);
  const ahead = rollsOf(number).share('ahead') * cycle;
  const hands = expertsHands(held);
  let playing: { act: Cast; session: Session<Cast>; ran: number } | null = null;

  const paintDemo = (act: Cast, at: number, glass: Glass): void => {
    const isOn = playing?.act === act;
    if (
      playing === null ||
      !isOn ||
      at < playing.ran ||
      at > playing.ran + LEAP
    ) {
      const session = sessionOf({
        acts: [act],
        voiceOf: () => null,
        seed: CRITIC_SEED,
        areDoorsAlike: true,
        says: {
          won: ({ words }) => words.won,
          lost: ({ words }) => words.lost,
        },
      });
      playing = { act, session, ran: 0 };
    }
    playing.session.run(at - playing.ran, hands);
    playing.ran = at;
    playing.session.paint(glass);
  };

  /** The turn that is on at `clock`, and how many seconds into it that is. */
  const turnAt = (
    clock: number,
  ): { turn: Turn | undefined; seconds: number } => {
    let seconds = (clock + ahead) % cycle;
    for (const turn of turns) {
      if (seconds < turn.lasts) return { turn, seconds };
      seconds -= turn.lasts;
    }
    return { turn: turns.at(-1), seconds: 0 };
  };

  const paint = (clock: number, glass: Glass): void => {
    const { turn, seconds } = turnAt(clock);
    if (turn === undefined) return;
    const { act, card, demo } = turn;
    if (seconds < TITLE) {
      picture.paint({ show: 'title', prompt: 'PRESS BUTTON', seconds }, glass);
      return;
    }
    const later = seconds - TITLE;
    if (later < card) {
      const line = kinLine(kin);
      act.picture.paint({ show: 'card', kin: line, seconds: later }, glass);
      return;
    }
    if (later < card + demo) {
      paintDemo(act, later - card, glass);
      return;
    }
    const scores = tableOf(held, bestOf());
    picture.paint({ show: 'scores', scores, seconds: later }, glass);
  };

  return { paint, turnedAt: (clock) => clock - turnAt(clock).seconds };
}
