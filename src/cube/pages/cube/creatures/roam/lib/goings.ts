import { pick } from '@/kernel/shared/lib/collections';
import type { Timed, WithSpeed } from '@/kernel/shared/typings';

import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import { nearestTurn, shortTurn } from '@/cube/shared/lib/turn';
import type { InRoom } from '@/cube/entities/world';
import type { Elbowed, Floor } from '@/cube/features/decor';

import { gapBetween, type Spot, type Standing } from './spots';
import type { Threshold } from './thresholds';
import { walkable, type Way, wayOver } from './ways';

/** What a way through a room starts or ends at. */
export type End = Spot | Threshold;

/** How one gets about: how wide, and how fast, in room sides a second. */
export type Goer = WithSpeed & Elbowed;

/** One who goes somewhere, at an instant. */
export type Stepped = Standing & {
  /** How far this leg of the way has come, and how much of its turning if it is one, in radians. */
  covered: number;
  swivelled: number;
  /** Which way it goes from the way it looks, in radians to the right. */
  bears: number;
  /** At how much of its full speed. */
  briskness: number;
};

/** A leg of a way: the `seconds` it takes if nothing presses, and how one stands `share` of the way through it. */
type Leg = Timed & { at: (share: number) => Stepped };

/** A way from one end to another in the time there is, as one stands `t` seconds into it. */
export type Going = { at: (t: number) => Stepped };

/** Told of the seconds one in no hurry would like for it. */
export type Wanting = { wants: number };

/** A way as it is before it is gone, and it gone in however many seconds there are. */
type Routed = Wanting & { goneIn: (lasts: number) => Going };

const LEAST_TAKES = 1.5;
/** Seconds a radian of turning on the spot takes. */
const TURNS_IN = 1.2;
/** Seconds it takes to get up to speed, and as many to stop. */
const GATHERS = 1.6;
/** Nearer than this it goes without turning to where it is going, in room sides. */
const SIDLED = 0.12;
/** The cosine of how far off the straight way back to a threshold a place still counts as back from it. */
const TURNS_BACK = 0.7;
/** How much slower than it likes it goes, where there is time, before it would rather stand still a while. */
const DAWDLES = 1.25;
/** Seconds it is not worth standing still for. */
const A_MOMENT = 4;

const isThreshold = (end: End): end is Threshold => 'on' in end;

const isSame = (a: InRoom, b: InRoom): boolean => gapBetween(a, b) < 1e-6;

/** Whether `place` lies so straight back towards the line of a threshold from its inside that a way there would turn right round. */
function isBackFrom({ inside, inwards }: Threshold, place: InRoom): boolean {
  const [east, south] = [place.u - inside.u, place.v - inside.v];
  const inward = east * inwards.u + south * inwards.v;
  return inward < -TURNS_BACK * Math.hypot(east, south);
}

/** One who goes nowhere, but stands at `at`. */
export const standingStill = (at: Standing): Stepped => ({
  ...at,
  covered: 0,
  swivelled: 0,
  bears: 0,
  briskness: 0,
});

/** Standing still at `at` for so many `seconds`. */
const resting = (at: Standing, seconds: number): Leg => ({
  seconds,
  at: () => standingStill(at),
});

/** Turning where it stands, from `at` to `yaw`, the way of the lesser turn. */
function turning(at: Standing, yaw: number): Leg {
  const angle = nearestTurn(at.yaw, yaw) - at.yaw;
  const size = Math.abs(angle);
  return {
    seconds: size < 0.02 ? 0 : Math.max(LEAST_TAKES, TURNS_IN * size),
    at: (share) => {
      const eased = smooth(share);
      return {
        ...standingStill(at),
        yaw: at.yaw + angle * eased,
        swivelled: eased * size,
        briskness: 4 * share * (1 - share),
      };
    },
  };
}

/** Going from `at` to `to` without a turn. */
function sidling(at: Standing, to: InRoom, speed: number): Leg {
  const [east, south] = [to.u - at.u, to.v - at.v];
  const off = Math.hypot(east, south);
  return {
    seconds: off < 1e-4 ? 0 : Math.max(LEAST_TAKES, off / speed + 1),
    at: (share) => {
      const eased = smooth(share);
      return {
        ...standingStill(at),
        u: lerp(at.u, to.u, eased),
        v: lerp(at.v, to.v, eased),
        covered: eased * off,
        bears: Math.atan2(south, east) - at.yaw,
        briskness: 4 * share * (1 - share),
      };
    },
  };
}

/** Walking `path` from so far along it to so far. */
function walking(path: Way, from: number, to: number, speed: number): Leg {
  const far = to - from;
  const takes =
    far > speed * GATHERS
      ? far / speed + GATHERS
      : 2 * Math.sqrt((far * GATHERS) / speed);
  const gathers = Math.min(0.5, GATHERS / Math.max(takes, 1e-6));
  return {
    seconds: far < 1e-4 ? 0 : takes,
    at: (share) => {
      const near = Math.min(share, 1 - share);
      const slow =
        near < gathers ? (near * near) / (2 * gathers) : near - gathers / 2;
      const done = slow / (1 - gathers);
      const gone = far * (share < 0.5 ? done : 1 - done);
      return {
        ...standingStill(path.at(from + gone)),
        covered: gone,
        briskness: Math.min(1, near / gathers),
      };
    },
  };
}

/** The leg of `legs`, one after another, that `t` falls in, and how one stands then. */
function through(legs: readonly Leg[], t: number): Stepped {
  let left = Math.max(0, t);
  for (const [nth, { seconds, at }] of legs.entries()) {
    if (left < seconds || nth === legs.length - 1) {
      return at(seconds === 0 ? 1 : clamp01(left / seconds));
    }
    left -= seconds;
  }
  throw new Error('A way of no legs');
}

/** A leg, or a place to stand still in for a `share` of whatever time is left over. */
type Planned = Leg | { rests: Standing; share: number };

const unhurried = (legs: readonly Planned[]): number =>
  legs.reduce((sum, leg) => sum + ('seconds' in leg ? leg.seconds : 0), 0);

/** `legs` in `lasts` seconds: hurried where that is too few, and where it is too many slowed and with `rest`s for what is left. */
function timed(legs: readonly Planned[], lasts: number): Leg[] {
  const takes = unhurried(legs);
  const most = lasts / Math.max(takes, 1e-6);
  const spare = lasts - DAWDLES * takes;
  const slowed = spare < A_MOMENT && takes > 0 ? most : Math.min(most, DAWDLES);
  const rest = Math.max(0, lasts - slowed * takes);
  return legs
    .map((leg) =>
      'seconds' in leg
        ? { ...leg, seconds: leg.seconds * slowed }
        : resting(leg.rests, rest * leg.share),
    )
    .filter((leg) => leg.seconds > 0);
}

/**
 * The way over `floor` from `from` to `to` for one of such a `gait`. It never
 * stands still on a threshold, where a door may be waiting, but at a spot it
 * goes from or to, or in the middle of a room it only crosses.
 */
export function routed(
  floor: Floor,
  [from, to]: readonly [End, End],
  gait: Goer,
): Routed {
  if (isThreshold(from) && isThreshold(to) && isSame(from.on, to.on)) {
    // Out again by the way it came in: it turns round just inside.
    const yaw = Math.atan2(from.inwards.v, from.inwards.u);
    const turns = { at: { ...from.inside, yaw }, via: from.inside };
    const [into, back] = [
      routed(floor, [from, turns], gait),
      routed(floor, [turns, to], gait),
    ];
    return {
      wants: into.wants + back.wants,
      goneIn: (lasts) => {
        const half = lasts / 2;
        const [first, last] = [into.goneIn(half), back.goneIn(half)];
        return { at: (t) => (t < half ? first.at(t) : last.at(t - half)) };
      },
    };
  }
  const { elbows, speed } = gait;
  const [sets, comes] = [
    isThreshold(from) ? from.inside : from.via,
    isThreshold(to) ? to.inside : to.via,
  ];
  const [starts, ends] = [
    isThreshold(from) ? [from.on] : [],
    isThreshold(to) ? [to.on] : [],
  ];
  const isBeside =
    (isThreshold(from) && isBackFrom(from, comes)) ||
    (isThreshold(to) && isBackFrom(to, sets)) ||
    (!isThreshold(from) &&
      !isThreshold(to) &&
      gapBetween(sets, comes) < SIDLED);
  const legs: Planned[] = [];
  let at: Standing;
  if (isThreshold(from)) {
    at = { ...from.on, yaw: Math.atan2(from.inwards.v, from.inwards.u) };
  } else {
    at = { ...from.at };
    const share = isThreshold(to) ? 1 : 0.5;
    legs.push({ rests: at, share }, sidling(at, sets, speed));
    at = { ...at, ...pick(sets, 'u', 'v') };
  }
  if (isBeside) {
    if (isThreshold(from)) {
      const into = walkable([from.on, sets]);
      legs.push(walking(into, 0, into.measures, speed));
      at = into.at(into.measures);
    }
    legs.push(sidling(at, comes, speed));
    at = { ...at, ...pick(comes, 'u', 'v') };
    if (isThreshold(to)) {
      const out = walkable([comes, to.on]);
      legs.push(
        turning(at, out.at(0).yaw),
        walking(out, 0, out.measures, speed),
      );
    }
  } else {
    const path = walkable([
      ...starts,
      ...wayOver(floor, sets, comes, elbows),
      ...ends,
    ]);
    const { measures } = path;
    const [first, half, last] = [
      path.at(0),
      path.at(measures / 2),
      path.at(measures),
    ];
    if (!isThreshold(from)) legs.push(turning(at, first.yaw));
    if (isThreshold(from) && isThreshold(to)) {
      legs.push(
        walking(path, 0, measures / 2, speed),
        { rests: half, share: 1 },
        walking(path, measures / 2, measures, speed),
      );
    } else legs.push(walking(path, 0, measures, speed));
    at = last;
  }
  if (!isThreshold(to)) {
    const yaw = nearestTurn(at.yaw, to.at.yaw);
    const share = isThreshold(from) ? 1 : 0.5;
    legs.push(turning(at, yaw), sidling({ ...at, yaw }, to.at, speed), {
      rests: { ...to.at, yaw },
      share,
    });
  }
  return {
    wants: unhurried(legs),
    goneIn: (lasts) => {
      const all = timed(legs, lasts);
      return {
        at: (t) => {
          const stepped = through(all, t);
          return { ...stepped, yaw: shortTurn(stepped.yaw) };
        },
      };
    },
  };
}

/** `routed`, gone in the `lasts` seconds there are. */
export const goingOver = (
  floor: Floor,
  ends: readonly [End, End],
  gait: Goer,
  lasts: number,
): Going => routed(floor, ends, gait).goneIn(lasts);
