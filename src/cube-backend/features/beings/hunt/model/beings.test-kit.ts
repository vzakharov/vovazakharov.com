import type { Being, Death, Location } from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  firstOf,
  type Passing,
  type Room,
  roomBeyond,
  roomKey,
  route,
} from '@/cube/entities/world';

import {
  type Course,
  type Life,
  sampled,
  sensed,
  type ShowerIn,
  standing,
  threaded,
} from '../../course';
import { type Beings, beingsOf } from './beings';

const SHOWERS = 13;

/** Water in one room of forty, always running. */
const showerIn: ShowerIn = ({ grain }, n, now) =>
  n === SHOWERS && grain % 40 === 0
    ? { foot: [0.5, 0, 0.5], until: now + 60 }
    : null;

export const senses = sensed(showerIn, SHOWERS);

export const NOW = Date.UTC(2026, 11, 23, 12);

/** A body standing in the middle of `room`, or at `u`, `v` of it. */
export const standsIn = (room: Room, u = 0.5, v = 0.5): Location => ({
  room: roomKey(room),
  u,
  v,
  eyeAbove: EYE_HEIGHT,
  scale: 1,
  yaw: 0,
});

/** One that hunts `who` from `at`, having no way chosen yet. */
export const revenantAt = (
  at: Location,
  quarry: Location,
  id = 'one',
  { room } = at,
): Life => ({
  id,
  by: 'who',
  home: { room, beat: 0 },
  being: { state: 'hunting', since: NOW },
  plan: { course: standing(at, NOW, 0), next: { do: 'look' } },
  heading: 0,
  legs: 0,
  quarry,
  stirred: 0,
  aimed: null,
  refuge: false,
  burns: 0,
  hides: false,
  rests: 0,
  behind: null,
});

/** One in the middle of a lunge at `quarry`. */
export const lungingAt = (
  at: Location,
  quarry: Location,
  id?: string,
): Life => ({
  ...revenantAt(at, quarry, id),
  being: { state: 'lunging', since: NOW },
  aimed: quarry,
});

/** A being as whoever watches its room is told of it. */
export type Shown = { pose: Location; being: Being };

/** What a stage has seen: each being as last shown and as last stored, the deaths, and who went home. */
export type Stage = {
  beings: Beings;
  shown: Map<string, Shown>;
  rows: Map<string, Life>;
  deaths: Array<{ account: string; death: Death }>;
  /** How many sins their quarry was told of, each time. */
  owed: number[];
  settled: string[];
  /** The rooms their quarry has bought, by key. */
  owned: Set<string>;
  /** When the match their quarry struck last burns out. */
  match: { burns: number };
};

/** Beings brought back from `rows`, by what each `knows` of the world, before whoever `watched` says is to know of them, and by default sees them. */
export function staged(
  rows: Iterable<Life> = [],
  watched: (room: string) => boolean = () => true,
  seen = watched,
  mayCross = false,
  knows = senses,
): Stage {
  const stage = {
    shown: new Map<string, Shown>(),
    rows: new Map([...rows].map((life) => [life.id, life])),
    deaths: new Array<{ account: string; death: Death }>(),
    owed: new Array<number>(),
    settled: new Array<string>(),
    owned: new Set<string>(),
    match: { burns: 0 },
  };
  const beings = beingsOf({
    senses: knows,
    rows: {
      all: () => [...stage.rows.values()],
      put: (life) => {
        stage.rows.set(life.id, life);
      },
      drop: (id) => {
        stage.rows.delete(id);
      },
    },
    show: ({ id, pose, being }) => {
      if (pose === null || being === undefined) stage.shown.delete(id);
      else stage.shown.set(id, { pose, being });
    },
    seen,
    watched,
    bodyOf: (account) => `body of ${account}`,
    isOwn: (account, room) => account === 'who' && stage.owned.has(room),
    burnsUntil: () => stage.match.burns,
    kill: (account, death) => {
      stage.deaths.push({ account, death });
    },
    owes: (_account, sins) => {
      stage.owed.push(sins);
    },
    mayCross,
    settle: (room) => {
      stage.settled.push(roomKey(room));
    },
  });
  return { ...stage, beings };
}

/** Ticks `beings` whenever they ask to be, till `isOver` or `until`; when that was, and the milliseconds of the slowest tick. */
export function ticked(
  { beings }: Stage,
  from: number,
  until: number,
  isOver: () => boolean = () => false,
): { now: number; slowest: number } {
  let now = from;
  let slowest = 0;
  while (now < until && !isOver()) {
    const asked = performance.now();
    const next = beings.tick(now);
    slowest = Math.max(slowest, performance.now() - asked);
    if (next === null) break;
    now = Math.max(now + 1, next);
  }
  return { now, slowest };
}

/**
 * How many portals the one being of `stage` goes `through` in `state`, up to
 * `most`, and how many of them straight `back` into the one it came out of last.
 */
export function passed(
  stage: Stage,
  state: Being['state'],
  most = Infinity,
): { through: number; back: number } {
  let [through, back] = [0, 0];
  let was: Life | undefined;
  ticked(stage, NOW, NOW + 86_400_000, () => {
    const [life] = stage.rows.values();
    const isOut = life?.behind !== was?.behind;
    if (life?.being.state === state && was?.being.state === state && isOut) {
      through += 1;
      const { next } = was.plan;
      const { room, isEast } = was.behind ?? {};
      if (
        next.do === 'through' &&
        next.door.room === room &&
        next.door.isEast === isEast
      )
        back += 1;
    }
    was = life;
    return (
      life === undefined ||
      through >= most ||
      (through > 0 && life.being.state !== state)
    );
  });
  return { through, back };
}

/** Milliseconds between two words of where a player is. */
export const WORD = 100;

/**
 * Ticks `stage` with its quarry never still, a step this way and a step back
 * about `at`, till `isOver`, or by default their death, or `until`; when that
 * was.
 */
export function fidgeted(
  { beings, deaths }: Stage,
  at: Location,
  from: number,
  until: number,
  isOver: () => boolean = () => deaths.length > 0,
): number {
  let now = from;
  for (let word = 0; now < until && !isOver(); word += 1) {
    const u = at.u + (word % 2 === 0 ? 0.02 : 0);
    beings.whereabouts('who', { ...at, u }, now, false);
    beings.tick(now);
    now += WORD;
  }
  return now;
}

/** Long walks on the shower floor, by their steps and by the rooms they go through, the first of those where each is `from`. */
export const WALKS = [
  [700n, 900n],
  [1500n, 2100n],
  [3001n, 177n],
  [2222n, 3333n],
].map(([x = 0n, y = 0n]) => {
  const from: Room = { n: SHOWERS, x, y };
  const to = { x: x + 40n, y: y + 40n };
  const { steps } = firstOf(route(senses.rolled, SHOWERS, from, to), 70);
  return { from, steps, rooms: [from, ...steps.map((on) => roomBeyond(on))] };
});

export type Walk = (typeof WALKS)[number];

/** The course of a player from `at` through `steps`, `sidesPerSecond` fast. */
export const strolling = (
  at: Location,
  steps: readonly Passing[],
  sidesPerSecond: number,
  now: number,
): Course =>
  threaded(at, steps, { u: 0.5, v: 0.5 }, { sidesPerSecond, berth: 0.5 }, now);

/** Walks the quarry of `stage` from `at` through `steps`, from `from` for `ms`, `sees` called at every word. */
export function walked(
  stage: Stage,
  at: Location,
  steps: readonly Passing[],
  from: number,
  ms: number,
  sees?: (at: Location) => void,
): Location {
  const goes = strolling(at, steps, WALK_SPEED, from);
  for (let now = from; now < from + ms; now += WORD) {
    const is = sampled(goes, now);
    stage.beings.whereabouts('who', is, now, false);
    stage.beings.tick(now);
    if (stage.deaths.length > 0) break;
    sees?.(is);
  }
  return sampled(goes, from + ms);
}
