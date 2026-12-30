import { pick } from '@/kernel/shared/lib/collections';

import { roll, rollWith } from '@/dice/shared/roll';

import {
  CLEANS_FOR,
  type Location,
  POSES_FOR,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type Facing,
  farSideOf,
  firstOf,
  likelyRooms,
  plantedWord,
  type Room,
  roomAt,
  roomBefore,
  roomBeyond,
  roomKey,
  roomsTo,
} from '@/cube/entities/world';

import {
  type Amid,
  DOUSING,
  endOf,
  grounded,
  isWary,
  type Life,
  PACE,
  type Plan,
  REVENANTS_DOOR,
  sampled,
  type Senses,
  standing,
} from '../../course';
import { bestJump, doorNear, type Errand, type Leaving } from '../../jumps';
import { shyOf, warily } from './from-match';
import { hiding } from './hiding';
import { outsideOf } from './outside';
import { freeFrom, hasBather, wayTo } from './pack';
import { entryOn } from './refuge';
import { closingIn } from './standing-by';
import { comeOut, throughDoor } from './through-door';
import { waterNear } from './water';
import {
  along,
  COURSE_ROOMS,
  type Going,
  roamOn,
  ROOM_MIDDLE,
  walkTo,
  wander,
} from './ways';

const Rolls = roll.struct({
  being: roll.over(
    roll.key({ n: roll.int, x: roll.big, y: roll.big, beat: roll.int }),
    roll.struct({
      /** How wide it takes its corners, 0 to 1. */
      berth: roll.uniform(0, 1),
      heading: roll.uniform(0, 2 * Math.PI),
      /** How far its heading drifts at the end of each leg it roams. */
      drift: roll.over(roll.key({ leg: roll.int }), roll.uniform(-0.6, 0.6)),
    }),
  ),
});

const rolls = rollWith(Rolls, plantedWord);

/** The temper of the mannequin of `home`, the same each time it is lit. */
export const rollsOf = ({ room, beat }: Life['home']) =>
  rolls.being.at({ ...roomAt(room), beat });

/** What tells whether anybody has a room in sight. */
export type WithSeen = { seen: (room: string) => boolean };

/** What a being reckons with as it chooses its way. */
export type Knowing = Amid & WithSeen;

/** Seconds left to a lit being on the floor with showers: one is near anywhere on it. */
const TO_WATER = 30;

/** Seconds a revenant's door leaves it with: to walk to a door, and from the far one. */
const BY_REVENANTS_DOOR = 110;

/**
 * The portal `life` came out of, and whether it goes straight back in: one
 * that hunts does, as its quarry may; one that burns or is on its way home
 * goes by another first.
 */
const leaving = ({ being: { state }, behind }: Life): Leaving => ({
  behind:
    behind === null
      ? null
      : { ...roomAt(behind.room), ...pick(behind, 'isEast') },
  turnsBack: state !== 'lit' && state !== 'homing',
});

/** What a being does next, and the heading it leaves with, where it roams. */
type Choice = Plan & { heading?: number };

const look = (going: Going, heading: number): Choice => ({
  ...roamOn(going, heading),
  next: { do: 'look' },
});

/** The next way of one with no quarry to be had: anywhere at all on its floor. */
function wandering({ home, legs, heading }: Life, going: Going): Choice {
  const { drift } = rollsOf(home);
  const turned = (run: number) => drift.at({ leg: legs + run });
  return { ...wander(going, heading, turned), next: { do: 'look' } };
}

/** The next way of a burning being: to water, else by the best door near, else on. */
function fleeing(life: Life, going: Going): Choice {
  const { senses, at, sets } = going;
  const here = roomAt(at.room);
  const { rolled, showerFloor } = senses;
  if (here.n === showerFloor) {
    const water = waterNear(senses, here, sets, hasBather(going));
    if (water === null) return look(going, life.heading);
    const { course, whole } = walkTo(going, water.room, water);
    return { course, next: whole ? { do: 'douse' } : { do: 'look' } };
  }
  const jump = bestJump(rolled, here, sets, freeFrom(going), {
    sought: showerFloor,
    sidesPerSecond: PACE.lit,
    left: (_, room) => (room.n === showerFloor ? TO_WATER : null),
    ...leaving(life),
  });
  return jump === null
    ? look(going, life.heading)
    : throughDoor(going, jump, life.heading);
}

/** What a revenant wants of its doors: the floor its quarry is on. */
function errandTo({ rolled }: Senses, life: Life, quarry: Room): Errand {
  const sidesPerSecond = PACE.hunting;
  const sought = quarry.n;
  return {
    sought,
    sidesPerSecond,
    ...leaving(life),
    left: (from, room) => {
      const rooms =
        room.n === sought
          ? likelyRooms(rolled, sought, room, quarry)
          : Infinity;
      if (rooms <= REVENANTS_DOOR.honest) return rooms / sidesPerSecond;
      return room.n === sought || from === sought ? BY_REVENANTS_DOOR : null;
    },
  };
}

/** The seconds it stands posed at the least before its mannequin takes its place: a page may be late. */
const POSED = 1;

/** Where the mannequin of `home` stands. */
const standOf = ({ room, stood }: Life['home']): Location =>
  stood ?? { room, ...ROOM_MIDDLE, eyeAbove: EYE_HEIGHT, scale: 1, yaw: 0 };

/** `life` making for its stand, from `now` where it was not yet. */
export const homing = (life: Life, now: number): Life => ({
  ...life,
  being:
    life.being.state === 'homing'
      ? life.being
      : { state: 'homing', since: now },
  quarry: standOf(life.home),
});

/** Whether a revenant in `from` goes to `to` on foot rather than by a door. */
const isAfoot = ({ rolled }: Senses, from: Room, to: Room): boolean =>
  from.n === to.n &&
  roomsTo(rolled, from, to, REVENANTS_DOOR.honest) < Infinity;

/** The next way of a revenant after `quarry`, or of one homing to its stand there. */
function hunting(life: Life, going: Going, quarry: Location): Choice {
  const { senses, at, sets } = going;
  const here = roomAt(at.room);
  const there = roomAt(quarry.room);
  const { heading, being, hides } = life;
  const jump = isAfoot(senses, here, there)
    ? null
    : bestJump(
        senses.rolled,
        here,
        sets,
        freeFrom(going),
        errandTo(senses, life, there),
      );
  if (jump !== null) return throughDoor(going, jump, heading);
  if (here.n !== there.n) return look(going, heading);
  if (being.state === 'homing') {
    const { course, whole } = walkTo(going, there, quarry);
    return { course, next: { do: whole ? 'stand' : 'look' } };
  }
  const hidden = hides ? hiding(life, going, quarry) : null;
  if (hidden !== null) return { course: hidden, next: { do: 'look' } };
  const { steps, whole } = firstOf(wayTo(life, going, quarry), COURSE_ROOMS);
  const next = { do: 'look' as const };
  if (going.isOwn(at.room) || entryOn(going, steps) !== -1) {
    return { course: outsideOf(going, steps, quarry), next };
  }
  const { course } = along(going, steps, whole ? quarry : ROOM_MIDDLE);
  return {
    course: whole ? closingIn(life, going, steps, course, quarry) : course,
    next,
  };
}

/** The next way of a revenant after `quarry` with a match of theirs burning. */
function wary(life: Life, going: Going, quarry: Location): Choice {
  const course =
    (life.hides ? hiding(life, going, quarry) : null) ??
    shyOf(life, going, quarry);
  return course === null
    ? warily(hunting(life, going, quarry), going.sets)
    : { course, next: { do: 'look' } };
}

/** The gait of `life` as it is now. */
export function gaitOf({ home, being }: Life) {
  const { state } = being;
  const sidesPerSecond =
    state === 'doused' || state === 'homing' ? PACE.hunting : PACE[state];
  const { berth } = rollsOf(home);
  return { sidesPerSecond, berth };
}

function choiceOf(life: Life, going: Going): Choice {
  const { being, quarry } = life;
  if (being.state === 'lit') return fleeing(life, going);
  if (quarry === null) return wandering(life, going);
  const isShy = being.state === 'hunting' && isWary(life, going.sets);
  return (isShy ? wary : hunting)(life, going, quarry);
}

/** `life` with its next way chosen from `at` at `now`. */
export function chosen(
  life: Life,
  amid: Amid,
  at: Location,
  now: number,
): Life {
  const { senses } = amid;
  const { quarry, legs, home } = life;
  const going: Going = {
    ...amid,
    at: grounded(senses, at),
    sets: now,
    ...gaitOf(life),
  };
  const choice = choiceOf(
    { ...life, quarry: quarry && grounded(senses, quarry) },
    going,
  );
  const { course, next, heading } = choice;
  const drift = rollsOf(home).drift.at({ leg: legs });
  return {
    ...life,
    plan: { course, next },
    aimed: quarry,
    legs: legs + 1,
    heading: heading === undefined ? life.heading : heading + drift,
  };
}

/**
 * Where a being on `door`'s brink comes out: where the minute has the door
 * lead; or, for a revenant nobody sees whose quarry's floor is too wide to
 * cross on foot, out of the portal nearest its quarry. Null where it is shut.
 */
function farSideFor(
  { being, quarry }: Life,
  { senses, seen }: Knowing,
  door: Facing,
  now: number,
): Facing | null {
  const { rolled } = senses;
  const far = farSideOf(door, now, rolled);
  if (far === null || being.state === 'lit' || quarry === null) return far;
  const there = roomAt(quarry.room);
  if (far.n !== there.n && door.n !== there.n) return far;
  if (isAfoot(senses, roomBeyond(far), there)) return far;
  if (seen(roomKey(roomBefore(door)))) return far;
  const isUnseen = (bent: Facing): boolean =>
    !seen(roomKey(roomBefore(bent))) && !seen(roomKey(roomBeyond(bent)));
  const { honest, least } = REVENANTS_DOOR;
  return doorNear(rolled, there, least, honest, isUnseen) ?? far;
}

/** `life` at the end of its course: what the course was for, done, and the next one chosen. */
export function arrived(life: Life, knowing: Knowing): Life {
  const { course, next } = life.plan;
  const now = endOf(course);
  const at = sampled(course, now);
  switch (next.do) {
    case 'look': {
      return chosen(life, knowing, at, now);
    }
    case 'through': {
      const { room, isEast, toward } = next.door;
      const door = { ...roomAt(room), isEast, toward };
      const far = farSideFor(life, knowing, door, now);
      if (far === null) return chosen(life, knowing, at, now);
      const behind = { room: roomKey(far), ...pick(far, 'isEast') };
      const out = comeOut(at, door, far);
      return chosen({ ...life, behind }, knowing, out, now);
    }
    case 'douse': {
      const then = life.by === null ? 'home' : 'hunt';
      return {
        ...life,
        being: { state: 'doused', since: now },
        plan: { course: standing(at, now, DOUSING), next: { do: then } },
      };
    }
    case 'hunt': {
      const being = { state: 'hunting' as const, since: now };
      return chosen({ ...life, being }, knowing, at, now);
    }
    case 'home': {
      return chosen(homing(life, now), knowing, at, now);
    }
    case 'stand': {
      const { being, home } = life;
      const clean = CLEANS_FOR - (now - being.since) / 1000;
      const { yaw } = standOf(home);
      const stands = standing(at, now, Math.max(POSES_FOR + POSED, clean), yaw);
      return { ...life, plan: { course: stands, next: { do: 'settle' } } };
    }
    case 'settle': {
      return life;
    }
    default: {
      return next satisfies never;
    }
  }
}
