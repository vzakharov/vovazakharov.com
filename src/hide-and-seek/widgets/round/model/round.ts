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
import { SHOWER_FLOOR, showerIn } from '@/cube/features/happenings';

import { beingsOf, type Life, sensed } from '@/cube-backend/features/beings';
import {
  chances,
  standsIn,
  TOLD_MS,
} from '@/cube-backend/features/simulated-player';

import {
  type Level,
  levelAbout,
  SEEN_WITHIN,
  sightAlong,
  walls,
} from '@/hide-and-seek/features/level';

import { type Input, steerOf } from './input';
import { packAbout, type Rules } from './pack';
import { type Body, strode } from './stride';

const senses = sensed(showerIn, SHOWER_FLOOR);

/** Milliseconds a tick takes. */
export const TICK_MS = 10;
/** Milliseconds the avengers are given to come before the player can move. */
const SETTLES_MS = 150_000;

/** What has a room it began in. */
export type WithHome = { home: Room };

/** All that a round is but for what its player does: the room it begins in, its rules, the seed of its chance, and the moment, in milliseconds since the epoch. */
export type Start = Seeded & WithHome & { rules: Rules; begunAt: number };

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
  /** Has the avengers come, for `ms` milliseconds at the most; whether they are as near as they come. */
  settle: (ms: number) => boolean;
  /** One tick on, the player doing `input`, once they have. */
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
      const rooms = [...seenFrom(roomAt(key), SEEN_WITHIN, walls)];
      seen = { rooms, keys: new Set(rooms.map((room) => roomKey(room))) };
      was = key;
    }
    return seen;
  };
}

/** A round from `start`, its player in the middle of `home` and its avengers yet to come to them, as `settle` has them do. */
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
    owes: () => {
      // Nobody is fined here.
    },
    settle: () => {
      // Nothing outlives the page.
    },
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
  /** Runs their coming on by one look; whether they have come. */
  const come = (): boolean => {
    if (is.epochMs >= begins) return true;
    const isDead = is.diedAt !== null;
    const due = isDead ? begins : (beings.tick(is.epochMs) ?? begins);
    is = {
      ...is,
      epochMs: Math.min(begins, Math.max(is.epochMs + 1, due)),
      lives: [...lives.values()],
    };
    if (is.epochMs < begins) return false;
    tell();
    return true;
  };

  const struck = ({ burnsOut, matchesLeft, epochMs }: Moment) =>
    burnsOut > epochMs || matchesLeft === 0
      ? { burnsOut, matchesLeft }
      : {
          burnsOut: epochMs + 1000 * MATCH_BURNS_FOR,
          matchesLeft: matchesLeft - 1,
        };

  return {
    moment: () => is,
    settle: (ms) => {
      const till = performance.now() + ms;
      while (!come()) if (performance.now() >= till) return false;
      return true;
    },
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
