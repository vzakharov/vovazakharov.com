import { pick } from '@/kernel/shared/lib/collections';

import type { Glass } from '@/arcade/shared/glass';
import {
  type Coin,
  type Lasting,
  PASSING,
  playthroughOf,
  type Staged,
  type Tell,
  TICKS,
  type World,
} from '@/arcade/entities/game';
import {
  type Leaflet,
  leafletOf,
  type Mark,
  passing,
  type Picture,
  type Scene,
  type WithPicture,
} from '@/arcade/features/picture';
import type { Voice } from '@/arcade/features/sound';

/** An act as a session shows it. */
type Shown<Act> = Staged<Act> & WithPicture;

/** A play, and how it is heard and what it says. */
export type Seat<Act> = Coin<Act> & {
  /** Begins an act's sound; null for a play in silence. */
  voiceOf: (act: Act) => Voice | null;
  /** What the glass says over the board when `round` is won, when one is lost that leaves so many lives, and when the game is. */
  says: {
    won: (act: Act, round: number) => string;
    again: (act: Act, lives: number) => string;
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

/** Seconds of a clock at which whoever blinks for being safe is seen. */
const SEEN = 0.15;

/** A board as nothing moves on it, `since` of the way to its next tick. */
const stillOf = <Act extends Shown<Act>>(
  { game }: Act,
  world: World,
  since: number,
  over: string | null = null,
) =>
  ({
    show: 'game',
    game,
    world,
    since,
    over,
    seconds: SEEN,
    marks: [],
  }) as const satisfies Scene;

/** What tells of `first` and of every game inside it. */
function leafletOfNest<Act extends Shown<Act>>(first: Act): Leaflet {
  const pictures: Picture[] = [];
  for (let act: Act | null = first; act !== null; act = act.inside) {
    pictures.push(act.picture);
  }
  return leafletOf(pictures);
}

/** One person's play, seen and heard. */
export function sessionOf<Act extends Shown<Act>>({
  voiceOf,
  says,
  ...coin
}: Seat<Act>): Session<Act> {
  const { acts } = coin;
  const play = playthroughOf(coin);
  const act = (): Act => play.now().act;
  let { board } = play.now();
  let sounding: { act: Act; voice: Voice | null } | null = null;
  /** What has happened in the act that is on, by the seconds of the play. */
  let marks: Array<{ of: Mark; at: number }> = [];
  let leaflet: { act: Act; of: Leaflet } | null = null;
  /** The way through a door that is on, with what paints it. */
  let way: { of: object; paint: ReturnType<typeof passing> } | null = null;
  /** What was last written over the board. */
  let written: string | null = null;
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
  /** The cards that are up; null for none. */
  const cards = (): { of: Leaflet; ticks: number } | null => {
    const notice = play.notice();
    if (notice?.tells !== 'card') return null;
    const now = act();
    if (leaflet?.act !== now) leaflet = { act: now, of: leafletOfNest(now) };
    return { ...pick(leaflet, 'of'), ...pick(notice, 'ticks') };
  };
  const tick = (hands: Hands<Act>): void => {
    const input = hands(play.standing().ticks, act());
    const up = cards();
    up?.of.hear(input, up.ticks / TICKS);
    play.tick(input, tell);
    const now = play.now();
    if (now.board !== board) marks = [];
    ({ board } = now);
  };
  /** What is written over the board. */
  const lineOver = (): string | null => {
    const { status, nthRound, lives } = play.standing();
    if (status === 'playing') return null;
    if (status === 'won') return says.won(act(), nthRound);
    return play.isLost() || !acts.includes(act())
      ? says.lost(act())
      : says.again(act(), lives - 1);
  };
  /** Paints the way through a door, if one is on. */
  const paintPassage = (glass: Glass): boolean => {
    const passage = play.passage();
    if (passage === null) return false;
    const { outside, inside, door, ticks } = passage;
    const isIn = passage.way === 'in';
    if (way?.of !== passage) {
      const { act: outer } = outside;
      const { act: inner } = inside;
      way = {
        of: passage,
        paint: passing({
          outside: {
            ...pick(outer, 'picture'),
            // It stops where it was last seen, and goes on from where it stands.
            scene: stillOf(outer, outside.board, isIn ? 1 : 0),
          },
          inside: {
            ...pick(inner, 'picture'),
            scene: stillOf(inner, inside.board, 1, isIn ? null : written),
          },
          door,
        }),
      };
    }
    const gone = Math.min(1, (ticks + since()) / PASSING);
    way.paint(glass, isIn ? gone : 1 - gone);
    return true;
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
    // Nothing is played to a card, nor on the way through a door.
    if (play.notice()?.tells === 'card' || play.passage() !== null) return;
    sounding?.voice?.follow(play.standing());
  };

  return {
    reach,
    run: (seconds, hands) => {
      reach(reached + seconds, hands);
    },
    paint: (glass) => {
      const up = cards();
      if (up !== null) {
        up.of.paint(glass, 'PRESS BUTTON', (up.ticks + since()) / TICKS);
        return;
      }
      if (paintPassage(glass)) return;
      const notice = play.notice();
      const seconds = (play.ticks() + since()) / TICKS;
      const isMoving = notice === null && play.standing().status === 'playing';
      written = lineOver();
      marks = marks.filter(({ at }) => seconds - at < FLASH);
      act().picture.paint(
        {
          show: 'game',
          seconds,
          ...pick(act(), 'game'),
          world: board,
          since: isMoving ? since() : 1,
          marks: marks.map(({ of, at }) => ({ ...of, ago: seconds - at })),
          over: written,
          reminded: notice && (notice.ticks + since()) / TICKS,
        },
        glass,
      );
    },
    ...pick(play, 'standing', 'ticks', 'isLost', 'isOver'),
    act,
    hush,
  };
}
