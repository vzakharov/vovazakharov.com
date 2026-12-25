import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import {
  CRITIC_SEED,
  moveOf,
  readSentence,
  TICKS,
} from '@/arcade/entities/game';

import { kinLine } from '../lib/kin-line';
import type { Held } from './machine';
import { type Hands, type Session, sessionOf } from './session';

/** Seconds each part of what a machine shows by itself lasts. */
const TITLE = 8;
const CARD = 9;
const SCORES = 6;

/** The most seconds of the expert's play that whoever passes is shown. */
const DEMO = 24;

/** How long the glass is held once the expert's round is over: less than a session waits to go on. */
const PARTING = 2;

/** How far a clock may leap, in seconds, before the play is wound there from its beginning. */
const LEAP = 1;

/** The expert's own moves, tick by tick. */
export const expertsHands = ({ design, verdict }: Held): Hands => {
  const moves = verdict?.moves ?? [];
  const move = moveOf(design);
  return (tick) => moves[Math.floor(tick / move)] ?? 0;
};

/** How many scores the table has. */
const ROWS = 8;

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ.!'];

/** The best a machine has seen, by people nobody has met, and `best`, whoever is asking's own. */
function tableOf({ text }: Held, best: number | null) {
  const rolls = rollsOf(readSentence(text).number).under('scores');
  let score = rolls.whole('top', 40, 990) * 100;
  const theirs = Array.from({ length: ROWS }, (_, nth) => {
    const own = rolls.under(String(nth));
    const who = ['a', 'b', 'c'].map((at) => own.among(at, LETTERS)).join('');
    const row = { who, score };
    score = Math.floor((score * (0.62 + 0.3 * own.share('less'))) / 10) * 10;
    return row;
  });
  const all = best === null ? theirs : [...theirs, { who: 'YOU', score: best }];
  return all.toSorted((one, other) => other.score - one.score).slice(0, ROWS);
}

/** What a machine shows while nobody plays, over and over. */
export type Attract = {
  paint: (seconds: number, glass: Glass) => void;
  /** When the turn that is on at `seconds` began, its title first. */
  turnedAt: (seconds: number) => number;
};

/**
 * What a machine shows while nobody plays, as a function of the clock alone:
 * its name, how it is played, the expert at it, and the best scores by turns.
 */
export function attracting(held: Held, bestOf: () => number | null): Attract {
  const { picture, game, words, verdict, kin } = held;
  const round = (verdict?.best.ticks ?? 0) / TICKS + PARTING;
  const demo = verdict === null ? 0 : Math.min(DEMO, round);
  const cycle = TITLE + CARD + demo + SCORES;
  // Machines in a row do not all say the same at once.
  const { number } = readSentence(held.text);
  const ahead = rollsOf(number).share('ahead') * cycle;
  const hands = expertsHands(held);
  let playing: { session: Session; ran: number } | null = null;

  const paintDemo = (at: number, glass: Glass): void => {
    if (playing === null || at < playing.ran || at > playing.ran + LEAP) {
      const session = sessionOf({
        game,
        picture,
        voice: null,
        seed: CRITIC_SEED,
        says: { won: () => words.won, lost: words.lost },
      });
      playing = { session, ran: 0 };
    }
    playing.session.run(at - playing.ran, hands);
    playing.ran = at;
    playing.session.paint(glass);
  };

  const intoTurn = (clock: number): number => (clock + ahead) % cycle;

  const paint = (clock: number, glass: Glass): void => {
    const seconds = intoTurn(clock);
    if (seconds < TITLE) {
      picture.paint({ show: 'title', prompt: 'PRESS BUTTON', seconds }, glass);
      return;
    }
    const later = seconds - TITLE;
    if (later < CARD) {
      const line = kinLine(kin);
      picture.paint({ show: 'card', kin: line, seconds: later }, glass);
      return;
    }
    if (later < CARD + demo) {
      paintDemo(later - CARD, glass);
      return;
    }
    const scores = tableOf(held, bestOf());
    picture.paint({ show: 'scores', scores, seconds: later }, glass);
  };

  return { paint, turnedAt: (clock) => clock - intoTurn(clock) };
}
