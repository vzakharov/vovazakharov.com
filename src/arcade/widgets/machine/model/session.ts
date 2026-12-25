import { pick } from '@/kernel/shared/lib/collections';

import type { Glass } from '@/arcade/shared/glass';
import {
  runOf,
  type Staged,
  type Standing,
  type Tell,
  TICKS,
} from '@/arcade/entities/game';
import type { Mark, Picture } from '@/arcade/features/picture';
import type { Voice } from '@/arcade/features/sound';

import { briefingOf } from './briefing';

/** An act as a session shows it. */
export type Shown<Act> = Staged<Act> & { picture: Picture };

/** What a play is made of: the game's acts, how each is heard and what it says, and the seed its luck is thrown from. */
export type Seat<Act> = {
  acts: readonly Act[];
  /** Begins an act's sound; null for a play in silence. */
  voiceOf: (act: Act) => Voice | null;
  seed: number;
  /** Has every door open on the game the critic played, for its moves to fit. */
  areDoorsAlike?: boolean;
  /** Has each game's card stand before it, for somebody who presses buttons. */
  hasCards?: boolean;
  /** What the glass says over the board when `round` is won, and when the game is lost. */
  says: {
    won: (act: Act, round: number) => string;
    lost: (act: Act) => string;
  };
};

/** What the hands do: one input for as long as the frame lasts, or one for each tick of an act. */
export type Hands<Act> = number | ((tick: number, act: Act) => number);

export type Session<Act> = {
  /** Runs on by `seconds`. */
  run: (seconds: number, hands: Hands<Act>) => void;
  /** Paints it as it stands. */
  paint: (glass: Glass) => void;
  standing: () => Standing;
  /** The act on the glass. */
  act: () => Act;
  isOver: () => boolean;
  dispose: () => void;
};

/** Seconds the glass is held between an act's end and what follows it. */
const HELD = 2.4;

/** Seconds the last glass stays before the machine is anybody's again. */
const PARTING = 4;

/** Seconds a flash is remembered. */
const FLASH = 1;

/** One person's play, from the coin to the last life. */
export function sessionOf<Act extends Shown<Act>>({
  acts,
  voiceOf,
  seed,
  areDoorsAlike = false,
  hasCards = false,
  says,
}: Seat<Act>): Session<Act> {
  const game = runOf(acts, seed, areDoorsAlike ? 0 : undefined);
  /** The act on the glass, and its sound. */
  let { act } = game.now();
  let voice = voiceOf(act);
  /** What has happened, by the clock. */
  let marks: Array<{ of: Mark; at: number }> = [];
  let clock = 0;
  /** Ticks gone by that have not been run. */
  let owed = 0;
  /** Seconds since the act ended. */
  let over = 0;
  const briefing = hasCards ? briefingOf<Act>() : null;
  briefing?.turnTo(act);

  const isPlaying = (): boolean => game.standing().status === 'playing';
  /** How long a card has been up; null for none. */
  const cardFor = (): number | null => briefing?.upFor() ?? null;
  const tell: Tell = (what, kind, x, y) => {
    marks.push({ of: { what, kind, x, y, ago: 0 }, at: clock - owed / TICKS });
    voice?.hear(what, kind);
  };
  /** Shows and sounds the act that is on by now. */
  const turnTo = (): void => {
    const { act: now } = game.now();
    if (now === act) return;
    act = now;
    marks = [];
    voice?.stop();
    voice = voiceOf(act);
    briefing?.turnTo(act);
  };
  const ticked = (hands: Hands<Act>): void => {
    while (owed >= 1 && isPlaying() && cardFor() === null) {
      owed -= 1;
      const input =
        typeof hands === 'number' ? hands : hands(game.standing().tick, act);
      game.tick(input, tell);
      turnTo();
    }
  };
  const goOn = (): void => {
    if (over < HELD || !game.goOn(tell)) return;
    turnTo();
    [over, owed, marks] = [0, 0, []];
  };
  /** What is written over the board. */
  const lineOver = (): string | null => {
    const { status, round } = game.standing();
    if (status === 'playing') return null;
    if (status === 'won') return says.won(act, round);
    return game.isOver() || !acts.includes(act) ? says.lost(act) : null;
  };

  return {
    run: (seconds, hands) => {
      clock += seconds;
      const given =
        briefing !== null && typeof hands === 'number'
          ? briefing.pass(hands, seconds)
          : hands;
      if (given === null) return;
      if (isPlaying()) {
        owed += seconds * TICKS;
        ticked(given);
        if (!isPlaying()) over = owed / TICKS;
      } else {
        over += seconds;
        goOn();
      }
      voice?.follow(game.standing());
    },
    paint: (glass) => {
      const seconds = cardFor();
      if (seconds !== null) {
        const foot = 'PRESS BUTTON';
        act.picture.paint({ show: 'card', foot, seconds }, glass);
        return;
      }
      marks = marks.filter(({ at }) => clock - at < FLASH);
      act.picture.paint(
        {
          show: 'game',
          seconds: clock,
          ...pick(act, 'game'),
          ...pick(game.now(), 'world'),
          since: isPlaying() ? Math.min(1, owed) : 1,
          marks: marks.map(({ of, at }) => ({ ...of, ago: clock - at })),
          over: lineOver(),
        },
        glass,
      );
    },
    ...pick(game, 'standing'),
    act: () => act,
    isOver: () => over > PARTING && game.isOver(),
    dispose: () => {
      voice?.stop();
    },
  };
}
