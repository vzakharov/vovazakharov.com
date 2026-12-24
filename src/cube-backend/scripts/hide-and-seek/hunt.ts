/** One round: a player on a real floor, and the server's own beings after them. */
import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Being,
  type Location,
  MATCH_BURNS_FOR,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type DoorWall,
  type Facing,
  farSideOf,
  type Heading,
  isRoom,
  type Pose,
  type Room,
  roomAt,
  roomKey,
  seenFrom,
} from '@/cube/entities/world';

import {
  beingsOf,
  type Life,
  type Parting,
  sampled,
} from '@/cube-backend/features/beings';

import { idle, senses, standsIn, TOLD_MS } from '../lib/simulated';
import { type Level, levelAbout, SEEN_WITHIN, sightAlong } from './level';
import { type Steer, strode } from './stride';

/**
 * How a round is played: with how many avengers, whether all but one of them
 * hide, whether those keep off each other's ways, whether nobody comes into
 * the room it begins in, and with how many matches.
 */
export type Rules = Parting & {
  pack: number;
  isHiding: boolean;
  isOwned: boolean;
  matchbox: number;
};

/** An avenger as it is at a moment: where it stands, how it is turned, and the rest of its way. */
export type Avenger = WithId &
  Point &
  Heading & {
    state: Being['state'];
    hides: boolean;
    way: Point[];
  };

export type Round = {
  /** The floor the player is on, laid out anew each time a portal takes them elsewhere. */
  level: Level;
  /** The room the round began in. */
  home: Room;
  player: Point & Heading;
  /** The room the player is in. */
  room: () => Room;
  /** The doors that stand open. */
  ajar: () => Facing[];
  /** The rooms the player sees anything of from anywhere in theirs, by which the avengers reckon. */
  seen: () => readonly Room[];
  /** Whether a portal in `wall` is shut this minute, a door into the room behind it. */
  isShut: (wall: DoorWall) => boolean;
  /** Those on the player's floor. */
  avengers: () => Avenger[];
  /** How many hunt from another floor. */
  elsewhere: () => number;
  /** Seconds since the player could first move. */
  lasts: () => number;
  isOver: () => boolean;
  /** Seconds the match in hand still burns. */
  burns: () => number;
  /** The matches left, the one in hand not among them. */
  matches: () => number;
  strike: () => void;
  /** Moves the world on by `seconds`; whether the server heard of the player meanwhile. */
  step: (seconds: number, steer: Steer) => boolean;
};

/** How far off the avengers start, in rooms either way. */
const STARTS = { least: 3, most: 7 } as const;
/** Milliseconds they are given to come before the player can move. */
const SETTLES_MS = 150_000;
/** A `pack` that hunts already, each of it somewhere about `home`, by `chance`. Where they hide, all are after one player; else each is after one of its own. */
function packAbout(
  home: Room,
  quarry: Location,
  { pack, isHiding }: Rules,
  chance: () => number,
  now: number,
): Life[] {
  const off = (): bigint => {
    const span = 2 * STARTS.most + 1;
    return BigInt(Math.floor(chance() * span) - STARTS.most);
  };
  const lives: Life[] = [];
  while (lives.length < pack) {
    const [east, south] = [off(), off()];
    const isNear =
      Math.max(Math.abs(Number(east)), Math.abs(Number(south))) < STARTS.least;
    const room = { ...home, x: home.x + east, y: home.y + south };
    if (isNear || !isRoom(room.n, room.x, room.y)) continue;
    const id = `avenger-${lives.length}`;
    const key = roomKey(room);
    lives.push({
      id,
      by: isHiding ? 'player' : id,
      home: { room: key, beat: 0 },
      being: { state: 'hunting', since: now },
      plan: {
        course: {
          room: key,
          starts: now,
          yaw: 0,
          faces: null,
          marks: [{ t: 0, east: 0.5, south: 0.5 }],
        },
        next: { do: 'look' },
      },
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
  }
  return lives;
}

/** Whether `a` is `b` or touches it, on one floor. */
const isNextTo = (a: Room, b: Room): boolean =>
  a.n === b.n && [a.x - b.x, a.y - b.y].every((off) => off >= -1n && off <= 1n);

/** The way out of an eye at `from` that it sees farthest along, of the four. */
const outlookOf = (level: Level, from: Point): number =>
  [0, 1, 2, 3]
    .map((quarter) => (quarter * Math.PI) / 2)
    .toSorted(
      (a, b) => sightAlong(level, from, b, []) - sightAlong(level, from, a, []),
    )[0] ?? 0;

/** A round begun in the middle of `home`, whose player can first move at `begins`, its avengers already come as near as they come to one who stands there. */
export function roundIn(
  home: Room,
  rules: Rules,
  chance: () => number,
  begins: number,
): Round {
  let level = levelAbout(home);
  const { eyeAbove, scale } = standsIn(home);
  let pose: Pose = {
    ...home,
    u: 0.5,
    v: 0.5,
    yaw: outlookOf(level, level.spotOf(home, 0.5, 0.5)),
    elevation: 0,
    eyeAbove,
    scale,
  };
  const whereabouts = (): Location => {
    const { u, v, yaw } = pose;
    return { room: roomKey(pose), u, v, yaw, scale, eyeAbove: EYE_HEIGHT };
  };
  let now = begins - SETTLES_MS;
  let [burnsOut, diedAt, toldAt, matches] = [0, 0, 0, rules.matchbox];
  let door: Facing | null = null;
  let seen = { from: '', rooms: new Array<Room>(), keys: new Set<string>() };
  const look = () => {
    const from = roomKey(pose);
    if (seen.from !== from) {
      const rooms = [...seenFrom(roomAt(from), SEEN_WITHIN, senses.walls)];
      seen = { from, rooms, keys: new Set(rooms.map((room) => roomKey(room))) };
    }
    return seen;
  };

  const lives = new Map(
    packAbout(home, whereabouts(), rules, chance, now).map((life) => [
      life.id,
      life,
    ]),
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
    seen: (key) => look().keys.has(key),
    watched: () => true,
    bodyOf: () => null,
    isOwn: (_, key) => rules.isOwned && key === roomKey(home),
    burnsUntil: () => burnsOut,
    kill: (_, { at }) => {
      if (diedAt === 0) diedAt = at;
    },
    owes: idle,
    settle: idle,
    ...pick(rules, 'isApart'),
  });
  const tell = () => {
    for (const account of accounts)
      beings.whereabouts(account, whereabouts(), now, false);
    beings.tick(now);
    toldAt = now;
  };

  tell();
  const isDead = (): boolean => diedAt !== 0;
  while (now < begins && !isDead())
    now = Math.min(begins, Math.max(now + 1, beings.tick(now) ?? begins));
  tell();

  const ajar = (): Facing[] => {
    const held = [...pushed.values()].flat().filter(({ opens }) => opens < now);
    const theirs = held.map(({ room, isEast, toward }) => ({
      ...roomAt(room),
      isEast,
      toward,
    }));
    return door === null ? theirs : [door, ...theirs];
  };

  const isHere = ({ plan }: Life): boolean =>
    roomAt(plan.course.room).n === pose.n;

  const move = (seconds: number, steer: Steer): void => {
    const was = pose;
    ({ pose, door } = strode({ pose, door }, steer, seconds, now));
    if (!isNextTo(was, pose)) level = levelAbout(pose);
  };

  return {
    get level() {
      return level;
    },
    home,
    get player() {
      const { u, v, yaw } = pose;
      return { ...level.spotOf(pose, u, v), yaw };
    },
    room: () => roomAt(roomKey(pose)),
    ajar,
    seen: () => look().rooms,
    isShut: (wall) => farSideOf({ ...wall, toward: 1 }, now) === null,
    elsewhere: () =>
      [...lives.values()].filter(
        (life) => !isHere(life) && life.being.state !== 'homing',
      ).length,
    avengers: () =>
      [...lives.values()]
        .filter((life) => isHere(life))
        .map((life) => {
          const { id, hides, plan, being } = life;
          const { state } = being;
          const { course } = plan;
          const { room, u, v, yaw } = sampled(course, now);
          const frame = roomAt(course.room);
          return {
            id,
            ...level.spotOf(roomAt(room), u, v),
            yaw,
            state,
            hides,
            way: course.marks
              .filter(({ t }) => course.starts + 1000 * t > now)
              .map(({ east, south }) => level.spotOf(frame, east, south)),
          };
        }),
    lasts: () => ((diedAt === 0 ? now : diedAt) - begins) / 1000,
    isOver: isDead,
    matches: () => matches,
    burns: () => Math.max(0, (burnsOut - now) / 1000),
    strike: () => {
      if (burnsOut > now || matches === 0) return;
      burnsOut = now + 1000 * MATCH_BURNS_FOR;
      matches -= 1;
    },
    step: (seconds, steer) => {
      now += 1000 * seconds;
      if (diedAt === 0) move(seconds, steer);
      const isDue = now >= toldAt + TOLD_MS;
      if (isDue) tell();
      return isDue && diedAt === 0;
    },
  };
}
