/** One round: a player on a real floor, and the server's own beings after them. */
import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import {
  type Being,
  type Location,
  MATCH_BURNS_FOR,
} from '@/cube/shared/backend-protocol';
import { DOORWAY_CUT } from '@/cube/shared/cube-boundary';
import { EYE_HEIGHT, RUN_SPEED, WALK_SPEED } from '@/cube/shared/lib/body';
import {
  type Ajar,
  type DoorWall,
  type Eastward,
  type Facing,
  type Heading,
  isPortal,
  isRoom,
  type Pose,
  type Room,
  roomAt,
  roomKey,
  seenFrom,
} from '@/cube/entities/world';
import { walk } from '@/cube/features/player/index.node-safe';

import {
  beingsOf,
  type Life,
  type Parting,
  sampled,
} from '@/cube-backend/features/beings';

import { idle, senses, standsIn, TOLD_MS } from '../lib/simulated';
import { type Level, levelAbout, SEEN_WITHIN, sightAlong } from './level';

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

/** Where a player is headed, 0 to 1 each way, whether at a run, and where they look, null for the way they go. */
export type Steer = Eastward & { isRunning: boolean; looks: number | null };

/** An avenger as it is at a moment: where it stands, how it is turned, and the rest of its way. */
export type Avenger = WithId &
  Point &
  Heading & {
    state: Being['state'];
    hides: boolean;
    way: Point[];
  };

export type Round = {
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
  avengers: () => Avenger[];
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
/** Room sides from the middle of a doorway at which a body pushes its door, and from which it lets it go. */
const DOOR = { opens: 0.3, shuts: 0.7 } as const;
/** How far to the side of a doorway's middle a body that walks at its wall still finds it. */
const BESIDE = 0.4;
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

/** The door a body at `pose` pushes as it goes `east` and `south`, swung away from it, and the way it goes to be through it. */
function pushedAt(
  { n, x, y, u, v }: Pose,
  steer: Steer,
): { door: Facing; goes: Steer } | null {
  const { east, south } = steer;
  const sides = [
    { off: 1 - u, along: v, goes: east, at: { x, y }, isEast: true },
    { off: u, along: v, goes: -east, at: { x: x - 1n, y }, isEast: true },
    { off: 1 - v, along: u, goes: south, at: { x, y }, isEast: false },
    { off: v, along: u, goes: -south, at: { x, y: y - 1n }, isEast: false },
  ];
  const side = sides.find(
    ({ off, along, goes, at, isEast }) =>
      off < DOOR.opens &&
      goes > 0.5 &&
      Math.abs(along - DOORWAY_CUT.middle) < BESIDE &&
      senses.walls.isDoor({ n, ...at, isEast }) &&
      !isPortal({ n, ...at, isEast }),
  );
  if (side === undefined) return null;
  const { along, at, isEast } = side;
  const aside = Math.max(-1, Math.min(1, 20 * (DOORWAY_CUT.middle - along)));
  return {
    door: { n, ...at, isEast, toward: at.x === x && at.y === y ? 1 : -1 },
    goes: { ...steer, ...(isEast ? { south: aside } : { east: aside }) },
  };
}

/** The middle of `wall`'s doorway on `level`. */
function doorwayOn(level: Level, wall: DoorWall): Point {
  const { isEast, ...room } = wall;
  const { middle } = DOORWAY_CUT;
  return level.spotOf(room, isEast ? 1 : middle, isEast ? middle : 1);
}

/** The way out of an eye at `from` that it sees farthest along, of the four. */
const outlookOf = (level: Level, from: Point): number =>
  [0, 1, 2, 3]
    .map((quarter) => (quarter * Math.PI) / 2)
    .toSorted(
      (a, b) => sightAlong(level, from, b, []) - sightAlong(level, from, a, []),
    )[0] ?? 0;

/** A round begun in the middle of `home` at `starts`, its avengers already come as near as they come to one who stands there. */
export function roundIn(
  home: Room,
  rules: Rules,
  chance: () => number,
  starts: number,
): Round {
  const level = levelAbout(home);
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
  let now = starts;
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
  const begins = starts + SETTLES_MS;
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

  const move = (seconds: number, steer: Steer): void => {
    if (steer.looks !== null) pose = { ...pose, yaw: steer.looks };
    if (Math.hypot(steer.east, steer.south) > 0.05) {
      const pushes = pushedAt(pose, steer);
      const { east, south, isRunning } = pushes?.goes ?? steer;
      const pace = isRunning ? RUN_SPEED : WALK_SPEED;
      const step = (pace * seconds) / Math.max(1, Math.hypot(east, south));
      door = pushes?.door ?? door;
      const leaf: Ajar | null =
        door === null ? null : { ...door, angle: Math.PI / 2 };
      pose = {
        ...walk(pose, east * step, south * step, {
          ...senses.walls,
          ajar: leaf,
        }),
        yaw: steer.looks ?? Math.atan2(south, east),
      };
    }
    if (door === null) return;
    const at = doorwayOn(level, door);
    const { x, y } = level.spotOf(pose, pose.u, pose.v);
    if (Math.hypot(at.x - x, at.y - y) > DOOR.shuts) door = null;
  };

  return {
    level,
    home,
    get player() {
      const { u, v, yaw } = pose;
      return { ...level.spotOf(pose, u, v), yaw };
    },
    room: () => roomAt(roomKey(pose)),
    ajar,
    seen: () => look().rooms,
    avengers: () =>
      [...lives.values()].map((life) => {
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
