import type { Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import {
  CRITIC_SEED,
  moveOf,
  readSentence,
  TICKS,
} from '@/arcade/entities/game';
import { PAGE_STANDS } from '@/arcade/features/picture';

import { kinLine } from '../lib/kin-line';
import type { Held } from './machine';
import { type Hands, type Session, sessionOf } from './session';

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

/** The expert's own moves, tick by tick. */
export const expertsHands = ({ design, verdict }: Held): Hands => {
  const moves = verdict?.moves ?? [];
  const move = moveOf(design);
  return (tick) => moves[Math.floor(tick / move)] ?? 0;
};

/** How many scores the table has. */
const LISTED = 8;

const INITIALS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.!';

/** The best a machine has seen, by people nobody has met, and `best`, whoever is asking's own. */
function tableOf({ text }: Held, best: number | null) {
  const rolls = rollsOf(readSentence(text).number).under('scores');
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

/**
 * What a machine shows while nobody plays, as a function of the clock alone:
 * its name, how it is played, the expert at it, and the best scores by turns.
 */
export function attracting(
  held: Held,
  bestOf: () => number | null,
): (seconds: number, glass: Glass) => void {
  const { text, picture, game, words, verdict, kin } = held;
  const round = (verdict?.best.ticks ?? 0) / TICKS + PARTING;
  const demo = verdict === null ? 0 : Math.min(DEMO, round);
  const card = Math.max(READING, picture.cardPages * PAGE_STANDS);
  const cycle = TITLE + card + demo + SCORES;
  // Machines in a row do not all say the same at once.
  const { number } = readSentence(text);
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
        says: { ...words, won: () => words.won },
      });
      playing = { session, ran: 0 };
    }
    playing.session.run(at - playing.ran, hands);
    playing.ran = at;
    playing.session.paint(glass);
  };

  return (clock, glass) => {
    const seconds = (clock + ahead) % cycle;
    if (seconds < TITLE) {
      picture.paint({ show: 'title', prompt: 'PRESS BUTTON', seconds }, glass);
      return;
    }
    const later = seconds - TITLE;
    if (later < card) {
      const line = kinLine(kin);
      picture.paint({ show: 'card', kin: line, seconds: later }, glass);
      return;
    }
    if (later < card + demo) {
      paintDemo(later - card, glass);
      return;
    }
    const scores = tableOf(held, bestOf());
    picture.paint({ show: 'scores', scores, seconds: later }, glass);
  };
}
