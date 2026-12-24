/**
 * One round: a player on a real floor, and the server's own beings after them.
 * It is a pure function of its `Start` and of what the player does at each
 * tick, so that the same of both plays the same round again.
 */
import { pick } from '@/kernel/shared/lib/collections';
import type { Seeded } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Being,
  type Location,
  MATCH_BURNS_FOR,
  type Pushed,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import type { AtEpoch } from '@/cube/shared/lib/clock';
import { type Room, roomAt, roomKey, seenFrom } from '@/cube/entities/world';

import { beingsOf, type Life } from '@/cube-backend/features/beings';

import { chances, idle, senses, standsIn, TOLD_MS } from '../lib/simulated';
import { type Input, steerOf } from './input';
import { type Level, levelAbout, SEEN_WITHIN, sightAlong } from './level';
import { packAbout, type Rules } from './pack';
import { type Body, strode } from './stride';

/** Milliseconds a tick takes. */
export const TICK_MS = 10;
/** Milliseconds the avengers are given to come before the player can move. */
const SETTLES_MS = 150_000;

/** All that a round is but for what its player does: the room it begins in, its rules, the seed of its chance, and the moment, in milliseconds since the epoch. */
export type Start = Seeded & { home: Room; rules: Rules; begunAt: number };

export type WithMatchbox = {
  /** The matches left, the one in hand not among them. */
  matchesLeft: number;
};

/** A round as it stands after a tick, never changed afterwards. */
export type Moment = Body &
  AtEpoch &
  WithMatchbox & {
    lives: readonly Life[];
    /** The doors the avengers push. */
    pushed: readonly Pushed[];
    /** When the match in hand burns out. */
    burnsOut: number;
    /** When the player died, null while they live. */
    diedAt: number | null;
  };

/** Says how a round stands now. */
export type Ongoing = { moment: () => Moment };

export type Round = Ongoing & {
  /** One tick on, the player doing `input`. */
  tick: (input: Input) => Moment;
};

/** When the player of a round from a start can first move. */
export const movesFrom = ({ begunAt }: Start): number => begunAt + SETTLES_MS;

/** The way out of an eye at `from` that it sees farthest along, of the four. */
const outlookOf = (level: Level, from: Point): number =>
  [0, 1, 2, 3]
    .map((quarter) => (quarter * Math.PI) / 2)
    .toSorted(
      (a, b) => sightAlong(level, from, b, []) - sightAlong(level, from, a, []),
    )[0] ?? 0;

/** The rooms anything is seen of from anywhere in a room, those of the last one asked about kept. */
export function lookout(): (from: Room) => {
  rooms: readonly Room[];
  keys: ReadonlySet<string>;
} {
  let was = '';
  let seen = { rooms: new Array<Room>(), keys: new Set<string>() };
  return (from) => {
    const key = roomKey(from);
    if (key !== was) {
      const rooms = [...seenFrom(roomAt(key), SEEN_WITHIN, senses.walls)];
      seen = { rooms, keys: new Set(rooms.map((room) => roomKey(room))) };
      was = key;
    }
    return seen;
  };
}

/** A round from `start`, its avengers already come as near as they come to one who stands in the middle of `home`. */
export function roundFrom(start: Start): Round {
  const { home, rules, seed, begunAt } = start;
  const { eyeAbove, scale, u, v } = standsIn(home);
  const level = levelAbout(home);
  const yaw = outlookOf(level, level.spotOf(home, u, v));
  let is: Moment = {
    pose: { ...home, u, v, yaw, elevation: 0, eyeAbove, scale },
    epochMs: begunAt,
    door: null,
    lives: [],
    pushed: [],
    burnsOut: 0,
    matchesLeft: rules.matchbox,
    diedAt: null,
  };
  const whereabouts = (): Location => ({
    room: roomKey(is.pose),
    ...pick(is.pose, 'u', 'v', 'yaw'),
    scale,
    eyeAbove: EYE_HEIGHT,
  });
  const seenAt = lookout();
  const lives = new Map(
    packAbout(home, whereabouts(), rules, chances(seed), begunAt).map(
      (life) => [life.id, life],
    ),
  );
  const accounts = new Set([...lives.values()].map(({ by }) => by));
  const pushed = new Map<string, NonNullable<Being['doors']>>();
  const beings = beingsOf({
    senses,
    rows: {
      all: () => [...lives.values()],
      put: (life) => {
        lives.set(life.id, life);
      },
      drop: (id) => {
        lives.delete(id);
      },
    },
    show: ({ id, being }) => {
      pushed.set(id, being?.doors ?? []);
    },
    seen: (key) => seenAt(is.pose).keys.has(key),
    watched: () => true,
    bodyOf: () => null,
    isOwn: (_, key) => rules.isOwned && key === roomKey(home),
    burnsUntil: () => is.burnsOut,
    kill: (_, { at }) => {
      is = { ...is, diedAt: is.diedAt ?? at };
    },
    owes: idle,
    settle: idle,
    ...pick(rules, 'isApart'),
  });
  const tell = (): void => {
    for (const account of accounts)
      beings.whereabouts(account, whereabouts(), is.epochMs, false);
    beings.tick(is.epochMs);
    is = {
      ...is,
      lives: [...lives.values()],
      pushed: [...pushed.values()].flat(),
    };
  };

  tell();
  const begins = movesFrom(start);
  const settled = (): boolean => is.epochMs >= begins || is.diedAt !== null;
  while (!settled()) {
    const due = beings.tick(is.epochMs) ?? begins;
    is = { ...is, epochMs: Math.min(begins, Math.max(is.epochMs + 1, due)) };
  }
  is = { ...is, epochMs: begins };
  tell();

  const struck = ({ burnsOut, matchesLeft, epochMs }: Moment) =>
    burnsOut > epochMs || matchesLeft === 0
      ? { burnsOut, matchesLeft }
      : {
          burnsOut: epochMs + 1000 * MATCH_BURNS_FOR,
          matchesLeft: matchesLeft - 1,
        };

  return {
    moment: () => is,
    tick: (input) => {
      is = { ...is, epochMs: is.epochMs + TICK_MS };
      if (is.diedAt === null) {
        if (input.strikes) is = { ...is, ...struck(is) };
        const went = strode(is, steerOf(input), TICK_MS / 1000, is.epochMs);
        is = { ...is, ...went };
      }
      if ((is.epochMs - begins) % TOLD_MS === 0) tell();
      return is;
    },
  };
}
