/** What is to be drawn and said of a moment of a round. */
import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import type { Being } from '@/cube/shared/backend-protocol';
import {
  type DoorWall,
  type Facing,
  type Heading,
  type InRoomOf,
  type Room,
  roomAt,
  roomKey,
} from '@/cube/entities/world';

import { type Life, sampled } from '@/cube-backend/features/beings';

import { type Level, levelAbout } from '@/hide-and-seek/features/level';

import {
  lookout,
  type Moment,
  movesFrom,
  type Start,
  type WithMatchbox,
} from './round';
import { isShutPortal } from './stride';

/** An avenger as it is at a moment: where it stands, how it is turned, and the rest of its way. */
export type Avenger = WithId &
  Point &
  Heading & {
    state: Being['state'];
    hides: boolean;
    way: Point[];
  };

/** Has gone on for so many seconds since the player could first move, till they died. */
export type Lasting = { lastedFor: number };

/** How a round goes for its player at a moment, `room` being the one they are in. */
export type Going = WithMatchbox &
  InRoomOf &
  Lasting & {
    /** How many hunt from another floor. */
    elsewhere: number;
    isCaught: boolean;
    /** Seconds the match in hand still burns. */
    burns: number;
  };

/** A moment laid out flat about the player. */
export type Scene = Going & {
  /** The floor the player is on. */
  level: Level;
  /** Where the room the round began in is, null on another floor. */
  home: Point | null;
  player: Point & Heading;
  /** The doors that stand open. */
  ajar: Facing[];
  /** The rooms the player sees anything of from anywhere in theirs, by which the avengers reckon. */
  seen: readonly Room[];
  /** Whether a portal in `wall` leads nowhere this minute. */
  isShut: (wall: DoorWall) => boolean;
  /** Those on the player's floor. */
  avengers: Avenger[];
};

/** Lays out the moments of the round from `start`, whatever their order. */
export function scenesOf(start: Start): (moment: Moment) => Scene {
  const { home } = start;
  const begins = movesFrom(start);
  const seenAt = lookout();
  let level = levelAbout(home);

  const avengerOf = (
    { id, hides, plan, being }: Life,
    now: number,
  ): Avenger => {
    const { course } = plan;
    const { room, u, v, yaw } = sampled(course, now);
    const frame = roomAt(course.room);
    return {
      id,
      ...level.spotOf(roomAt(room), u, v),
      yaw,
      ...pick(being, 'state'),
      hides,
      way: course.marks
        .filter(({ t }) => course.starts + 1000 * t > now)
        .map(({ east, south }) => level.spotOf(frame, east, south)),
    };
  };

  return ({
    pose,
    epochMs,
    door,
    lives,
    pushed,
    burnsOut,
    matchesLeft,
    diedAt,
  }) => {
    if (!level.holds(pose)) level = levelAbout(pose);
    const { n, u, v, yaw } = pose;
    const isHere = ({ plan }: Life): boolean =>
      roomAt(plan.course.room).n === n;
    const open = pushed
      .filter(({ opens }) => opens < epochMs)
      .map(({ room, isEast, toward }) => ({ ...roomAt(room), isEast, toward }));
    return {
      level,
      home: home.n === n ? level.spotOf(home, 0, 0) : null,
      player: { ...level.spotOf(pose, u, v), yaw },
      room: roomAt(roomKey(pose)),
      ajar: door === null ? open : [door, ...open],
      seen: seenAt(pose).rooms,
      isShut: (wall) => isShutPortal(wall, epochMs),
      avengers: lives
        .filter((life) => isHere(life))
        .map((life) => avengerOf(life, epochMs)),
      elsewhere: lives.filter(
        (life) => !isHere(life) && life.being.state !== 'homing',
      ).length,
      lastedFor: Math.max(0, ((diedAt ?? epochMs) - begins) / 1000),
      isCaught: diedAt !== null,
      burns: Math.max(0, (burnsOut - epochMs) / 1000),
      matchesLeft,
    };
  };
}
