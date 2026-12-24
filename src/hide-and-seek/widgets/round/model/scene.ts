/** What is to be drawn and said of a moment of a round. */
import { pick } from '@/kernel/shared/lib/collections';
import type { WithId } from '@/kernel/shared/typings';

import type { Point } from '@/scene/shared/lib/plane';

import type { Being } from '@/cube/shared/backend-protocol';
import {
  type DoorWall,
  type Facing,
  farSideOf,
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
  type Start,
  TICK_MS,
  type WithMatchbox,
} from './round';

/** A revenant as it is at a moment: where it stands, how it is turned, and the rest of its way. */
export type Revenant = WithId &
  Point &
  Heading & {
    state: Being['state'];
    hides: boolean;
    way: Point[];
  };

/** Has gone on for so many seconds since the player started, till they died. */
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
  /** The rooms the player sees anything of from anywhere in theirs, by which the revenants reckon. */
  seen: readonly Room[];
  /** Whether a portal in `wall` is shut this minute, a door into the room behind it. */
  isShut: (wall: DoorWall) => boolean;
  /** Those on the player's floor. */
  revenants: Revenant[];
};

/** Lays out the moments of the round from `start`, whatever their order, each with the ticks its player stood idle, `idled`, before they started. */
export function scenesOf(
  start: Start,
): (moment: Moment, idled: number) => Scene {
  const { home, movesFrom } = start;
  const seenAt = lookout();
  let level = levelAbout(home);

  const revenantOf = (
    { id, hides, plan, being }: Life,
    now: number,
  ): Revenant => {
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

  return (
    { pose, epochMs, door, lives, pushed, burnsOut, matchesLeft, diedAt },
    idled,
  ) => {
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
      isShut: (wall) => farSideOf({ ...wall, toward: 1 }, epochMs) === null,
      revenants: lives
        .filter((life) => isHere(life))
        .map((life) => revenantOf(life, epochMs)),
      elsewhere: lives.filter(
        (life) => !isHere(life) && life.being.state !== 'homing',
      ).length,
      lastedFor: Math.max(
        0,
        ((diedAt ?? epochMs) - movesFrom - idled * TICK_MS) / 1000,
      ),
      isCaught: diedAt !== null,
      burns: Math.max(0, (burnsOut - epochMs) / 1000),
      matchesLeft,
    };
  };
}
