import { pick } from '@/kernel/shared/lib/collections';

import type { Glass } from '@/arcade/shared/glass';
import {
  type Coin,
  type Lasting,
  playthroughOf,
  type Staged,
  type Tell,
  TICKS,
} from '@/arcade/entities/game';
import type { Mark, Picture } from '@/arcade/features/picture';
import type { Voice } from '@/arcade/features/sound';

/** An act as a session shows it. */
export type Shown<Act> = Staged<Act> & { picture: Picture };

/** A play, and how it is heard and what it says. */
export type Seat<Act> = Coin<Act> & {
  /** Begins an act's sound; null for a play in silence. */
  voiceOf: (act: Act) => Voice | null;
  /** What the glass says over the board when `round` is won, and when the game is lost. */
  says: {
    won: (act: Act, round: number) => string;
    lost: (act: Act) => string;
  };
};

/** What the hands do at each tick, given which of the act's it is. */
export type Hands<Act> = (tick: number, act: Act) => number;

/** A play that can be looked at. */
export type Painting = {
  /** Paints it as it stands. */
  paint: (glass: Glass) => void;
};

export type Session<Act> = Lasting &
  Painting & {
    /**
     * Runs on to `seconds` after the coin, in silence where that is far ahead;
     * then it may take no more than `atMost` milliseconds of its page's time, and
     * goes on from there at the next call.
     */
    reach: (seconds: number, hands: Hands<Act>, atMost?: number) => void;
    /** Runs on by `seconds`. */
    run: (seconds: number, hands: Hands<Act>) => void;
    /** The act on the glass. */
    act: () => Act;
    /** Ends its sound; it begins again, by `voiceOf`, as it next runs on. */
    hush: () => void;
  };

/** Seconds a flash is remembered. */
const FLASH = 1;

/** What a tick's own seconds may fall short of it by, for they are not whole. */
const HAIR = 1e-6;

/** How many ticks a session makes up for at once, heard. */
const LEAP = TICKS / 2;

/** One person's play, seen and heard. */
export function sessionOf<Act extends Shown<Act>>({
  voiceOf,
  says,
  ...coin
}: Seat<Act>): Session<Act> {
  const { acts } = coin;
  const play = playthroughOf(coin);
  const act = (): Act => play.now().act;
  let { world } = play.now();
  let sounding: { act: Act; voice: Voice | null } | null = null;
  /** What has happened in the act that is on, by the seconds of the play. */
  let marks: Array<{ of: Mark; at: number }> = [];
  /** The seconds after the coin it was last run on to. */
  let reached = 0;
  /** How far on that is from the last tick to the next, from 0 to 1. */
  const since = (): number =>
    Math.min(1, Math.max(0, reached * TICKS - play.ticks()));

  const tell: Tell = (what, kind, x, y) => {
    marks.push({ of: { what, kind, x, y, ago: 0 }, at: play.ticks() / TICKS });
    sounding?.voice?.hear(what, kind);
  };
  const hush = (): void => {
    sounding?.voice?.stop();
    sounding = null;
  };
  /** Sounds the act that is on by now. */
  const sound = (): void => {
    const now = act();
    if (sounding?.act === now) return;
    hush();
    sounding = { act: now, voice: voiceOf(now) };
  };
  const tick = (hands: Hands<Act>): void => {
    play.tick(hands(play.standing().ticks, act()), tell);
    const now = play.now();
    if (now.world !== world) marks = [];
    ({ world } = now);
  };
  /** What is written over the board. */
  const lineOver = (): string | null => {
    const { status, nthRound } = play.standing();
    if (status === 'playing') return null;
    if (status === 'won') return says.won(act(), nthRound);
    return play.isLost() || !acts.includes(act()) ? says.lost(act()) : null;
  };

  const reach = (
    seconds: number,
    hands: Hands<Act>,
    atMost = Infinity,
  ): void => {
    reached = seconds;
    const due = Math.floor(seconds * TICKS + HAIR);
    if (due - play.ticks() > LEAP) {
      hush();
      const until = performance.now() + atMost;
      do tick(hands);
      while (due > play.ticks() && performance.now() < until);
      return;
    }
    sound();
    while (due > play.ticks()) {
      tick(hands);
      sound();
    }
    if (play.cardFor() === null) sounding?.voice?.follow(play.standing());
  };

  return {
    reach,
    run: (seconds, hands) => {
      reach(reached + seconds, hands);
    },
    paint: (glass) => {
      const cardFor = play.cardFor();
      if (cardFor !== null) {
        const seconds = (cardFor + since()) / TICKS;
        const foot = 'PRESS BUTTON';
        act().picture.paint({ show: 'card', foot, seconds }, glass);
        return;
      }
      const seconds = (play.ticks() + since()) / TICKS;
      marks = marks.filter(({ at }) => seconds - at < FLASH);
      act().picture.paint(
        {
          show: 'game',
          seconds,
          ...pick(act(), 'game'),
          world,
          since: play.standing().status === 'playing' ? since() : 1,
          marks: marks.map(({ of, at }) => ({ ...of, ago: seconds - at })),
          over: lineOver(),
        },
        glass,
      );
    },
    ...pick(play, 'standing', 'ticks', 'isLost', 'isOver'),
    act,
    hush,
  };
}
