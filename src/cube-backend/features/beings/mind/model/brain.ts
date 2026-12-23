import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  CLEANS_FOR,
  type Location,
  POSES_FOR,
} from '@/cube/shared/backend-protocol';
import { EYE_HEIGHT } from '@/cube/shared/lib/body';
import {
  type Facing,
  farSideOf,
  planted,
  PORTALS,
  type Quarter,
  type Room,
  roomAt,
  roomBeyond,
  roomKey,
  under,
} from '@/cube/entities/world';

import {
  brokenOff,
  closeBy,
  type Course,
  DOUSING,
  endOf,
  headingTo,
  type Hole,
  HUNTERS_DOOR,
  isStill,
  type Life,
  likelyRooms,
  PACE,
  type Plan,
  roomBefore,
  roomsTo,
  sampled,
  type Senses,
  standing,
  STANDS_BY,
} from '../../course';
import { bestJump, doorNear, type Errand } from '../../jumps';
import { comeOut, throughDoor } from './through-door';
import { waterNear } from './water';
import {
  downHole,
  type Going,
  roamOn,
  toExit,
  upHole,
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

const rolls = rollWith(Rolls, pathHash(planted.seed));

/** The temper of the mannequin of `home`, the same each time it is lit. */
export const rollsOf = ({ room, beat }: Life['home']) =>
  rolls.being.at({ ...roomAt(room), beat });

/** Who sees what: whether anyone has a room in sight. */
export type Watched = (room: string) => boolean;

/** Seconds left to a lit being on the floor with showers: one is near anywhere on it. */
const TO_WATER = 30;

/** Seconds a hunter's door leaves it with: to walk to a door, and from the far one. */
const BY_HUNTERS_DOOR = 110;

/** The seconds one waiting in the exit's doorway stands there before it looks round. */
const WAITS_AT_EXIT = 3600;

/** The rooms a hunter will walk to the hole its quarry went down. */
const TO_HOLE = 50;

/** What a being does next, and the heading it leaves with, where it roams. */
type Choice = Plan & { heading?: number };

const look = (going: Going, heading: number): Choice => ({
  ...roamOn(going, heading),
  next: { do: 'look' },
});

/** The next way of one that has lost its quarry: anywhere at all on its floor. */
function wandering({ home, legs, heading }: Life, going: Going): Choice {
  const { drift } = rollsOf(home);
  const turned = (run: number) => drift.at({ leg: legs + run });
  return { ...wander(going, heading, turned), next: { do: 'look' } };
}

/** Whether `n` is a floor with no portal, gone to and from by holes alone. */
const isShallow = (n: number): boolean => n < PORTALS.first;

function holeOf({ holes }: Senses, n: number): Hole {
  const hole = holes.get(n);
  if (hole === undefined) throw new Error(`No hole known on floor ${n}`);
  return hole;
}

/** The next way of a burning being: to water, else by the best door near, else on. */
function fleeing(life: Life, going: Going): Choice {
  const { senses, at, sets } = going;
  const here = roomAt(at.room);
  const { rolled, showerFloor } = senses;
  if (here.n === showerFloor) {
    const water = waterNear(senses, here, sets);
    if (water === null) return look(going, life.heading);
    const { course, whole } = walkTo(going, water.room, water);
    return { course, next: whole ? { do: 'douse' } : { do: 'look' } };
  }
  if (isShallow(here.n)) return downHole(going, holeOf(senses, here.n));
  const jump = bestJump(rolled, here, sets, {
    sought: showerFloor,
    sidesPerSecond: PACE.lit,
    left: (_, room) => (room.n === showerFloor ? TO_WATER : null),
  });
  return jump === null
    ? look(going, life.heading)
    : throughDoor(going, jump, life.heading);
}

/** What a hunter wants of its doors: the floor its quarry is on, or the first with portals on the way up to it. */
function errandTo(senses: Senses, quarry: Room): Errand {
  const { rolled } = senses;
  const sidesPerSecond = PACE.hunting;
  const sought = Math.max(quarry.n, PORTALS.first);
  if (isShallow(quarry.n)) {
    const { room, quarter } = holeOf(senses, PORTALS.first - 1);
    const landing = under(room, quarter);
    return {
      sought,
      sidesPerSecond,
      left: (_, room6) =>
        room6.n === sought
          ? likelyRooms(rolled, sought, room6, landing) / sidesPerSecond
          : null,
    };
  }
  return {
    sought,
    sidesPerSecond,
    left: (from, room) => {
      const rooms =
        room.n === sought
          ? likelyRooms(rolled, sought, room, quarry)
          : Infinity;
      if (rooms <= HUNTERS_DOOR.honest) return rooms / sidesPerSecond;
      return room.n === sought || from === sought ? BY_HUNTERS_DOOR : null;
    },
  };
}

/** The quarter of `room` that the room `into`, under it, is under. */
const quarterOver = ({ x, y }: Room): Quarter => ({
  qx: (x & 1n) === 0n ? 0 : 1,
  qy: (y & 1n) === 0n ? 0 : 1,
});

/** The seconds it stands posed at the least before its mannequin takes its place: a page may be late. */
const POSED = 1;

/** Where the mannequin of `home` stands. */
const standOf = ({ room, stood }: Life['home']): Location =>
  stood ?? { room, u: 0.5, v: 0.5, eyeAbove: EYE_HEIGHT, scale: 1, yaw: 0 };

/** `life` making for its stand, from `now` where it was not yet. */
export const homing = (life: Life, now: number): Life => ({
  ...life,
  being:
    life.being.state === 'homing'
      ? life.being
      : { state: 'homing', since: now },
  quarry: standOf(life.home),
  fallen: null,
});

/** Milliseconds of a way not worth setting out on: the same way measured again comes out as much longer. */
const A_HAIR = 50;

/**
 * The way of a hunter on `course` to `quarry`, broken off short of a lunge
 * where it first has them in sight. One that is there already stands by, or,
 * where they are on the move out of its sight, goes on a stride at a time.
 */
function closingIn(
  life: Life,
  { senses, at, sets, sidesPerSecond, berth }: Going,
  course: Course,
  quarry: Location,
): Course {
  const { far, near, still, stands } = STANDS_BY;
  const [farthest, nearest] = far;
  const ends = endOf(course);
  const shortBy = (sides: number): number =>
    ends - (1000 * sides) / sidesPerSecond;
  const first = lerp(farthest, nearest, berth);
  const seen = [first, (first + near) / 2].find((sides) => {
    const from = sampled(course, shortBy(sides));
    const gait = { sidesPerSecond, berth };
    return closeBy(senses.rolled, from, quarry, gait, sets)?.isSeen === true;
  });
  const stops = shortBy(seen ?? near);
  if (stops > sets + A_HAIR) return brokenOff(course, stops);
  return isStill(life, sets)
    ? standing(at, sets, stands, headingTo(at, quarry))
    : brokenOff(course, Math.min(ends, sets + 1000 * still));
}

/** The next way of a hunter after `quarry`, or of one homing to its stand there. */
function hunting(life: Life, going: Going, quarry: Location): Choice {
  const { senses, at, sets } = going;
  const here = roomAt(at.room);
  const there = roomAt(quarry.room);
  const { rolled } = senses;
  const { fallen, heading, being } = life;
  if (fallen !== null) {
    const [from, into] = [roomAt(fallen.room), roomAt(fallen.into)];
    const isAfter = from.n === here.n && into.n === there.n;
    if (isAfter && roomsTo(rolled, here, from, TO_HOLE) < Infinity) {
      return downHole(going, { room: from, quarter: quarterOver(into) });
    }
  }
  const byHoles = Math.max(here.n, there.n) <= PORTALS.first;
  if (here.n !== there.n && (byHoles || isShallow(here.n))) {
    return there.n > here.n
      ? downHole(going, holeOf(senses, here.n))
      : upHole(going, holeOf(senses, here.n - 1));
  }
  // On the first floor with portals, one bound higher is already there.
  if (here.n === PORTALS.first && isShallow(there.n)) {
    return upHole(going, holeOf(senses, here.n - 1));
  }
  const isNear =
    here.n === there.n &&
    (isShallow(here.n) ||
      roomsTo(rolled, here, there, HUNTERS_DOOR.honest) < Infinity);
  const jump = isNear
    ? null
    : bestJump(rolled, here, sets, errandTo(senses, there));
  if (jump !== null) return throughDoor(going, jump, heading);
  if (here.n !== there.n) return look(going, heading);
  const { course, whole } = walkTo(going, there, quarry);
  if (being.state === 'homing') {
    return { course, next: { do: whole ? 'stand' : 'look' } };
  }
  return {
    course: whole ? closingIn(life, going, course, quarry) : course,
    next: { do: 'look' },
  };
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
  const { being, quarry, loose } = life;
  if (being.state === 'lit') return fleeing(life, going);
  if (loose) return wandering(life, going);
  return quarry === null ? outside(life, going) : hunting(life, going, quarry);
}

/** `life` with its next way chosen from `at` at `now`. */
export function chosen(
  life: Life,
  senses: Senses,
  at: Location,
  now: number,
): Life {
  const going: Going = { senses, at, sets: now, ...gaitOf(life) };
  const { quarry, legs, home } = life;
  const choice = choiceOf(life, going);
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

/** The next way of a hunter whose quarry is out on the island: to the doorway out, to wait. */
function outside(life: Life, going: Going): Choice {
  if (roomAt(going.at.room).n === 1) return toExit(going, WAITS_AT_EXIT);
  const { room } = holeOf(going.senses, 1);
  return hunting(life, going, { ...going.at, room: roomKey(room) });
}

/**
 * Where a being on `door`'s brink comes out: where the minute has the door
 * lead; or, for a hunter nobody sees whose quarry's floor is too wide to
 * cross on foot, out of the portal nearest its quarry. Null where it is shut.
 */
function farSideFor(
  { being, quarry }: Life,
  { rolled }: Senses,
  door: Facing,
  now: number,
  watched: Watched,
): Facing | null {
  const far = farSideOf(door, now, rolled);
  if (far === null || being.state === 'lit' || quarry === null) return far;
  const there = roomAt(quarry.room);
  if (isShallow(there.n) || (far.n !== there.n && door.n !== there.n)) {
    return far;
  }
  const { honest, least } = HUNTERS_DOOR;
  const isNear =
    far.n === there.n &&
    roomsTo(rolled, roomBeyond(far), there, honest) < Infinity;
  if (isNear) return far;
  if (watched(roomKey(roomBefore(door)))) return far;
  const bent = doorNear(rolled, there, least, honest);
  if (bent === null || watched(roomKey(roomBefore(bent)))) return far;
  return bent;
}

/** `life` at the end of its course: what the course was for, done, and the next one chosen. */
export function arrived(life: Life, senses: Senses, watched: Watched): Life {
  const { course, next } = life.plan;
  const now = endOf(course);
  const at = sampled(course, now);
  switch (next.do) {
    case 'look': {
      return chosen(life, senses, at, now);
    }
    case 'come-out': {
      const { yaw } = at;
      const out = { ...next.at, yaw };
      return chosen({ ...life, fallen: null }, senses, out, now);
    }
    case 'through': {
      const { room, isEast, toward } = next.door;
      const door = { ...roomAt(room), isEast, toward };
      const far = farSideFor(life, senses, door, now, watched);
      const out = far === null ? at : comeOut(at, door, far);
      return chosen({ ...life, fallen: null }, senses, out, now);
    }
    case 'douse': {
      return {
        ...life,
        being: { state: 'doused', since: now },
        plan: { course: standing(at, now, DOUSING), next: { do: 'hunt' } },
      };
    }
    case 'hunt': {
      const being = { state: 'hunting' as const, since: now };
      return chosen({ ...life, being }, senses, at, now);
    }
    case 'home': {
      return chosen(homing(life, now), senses, at, now);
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
