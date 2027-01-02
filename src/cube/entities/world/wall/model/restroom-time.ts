import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { type AtEpoch, HOUR_MS } from '@/cube/shared/lib/clock';

<<<<<<< HEAD
import { depthOf } from '../../floor';
import type { Room } from '../../room';
=======
import { depthOf } from '../../maze';
import type { InRoomOf, Room } from '../../room';
>>>>>>> origin/main

const Rolls = roll.struct({
  'restroom-time': roll.struct({
    rate: roll.uniform(0, 1),
    from: roll.uniform(0, 1),
    way: roll.uniform(0, 1),
  }),
});

/** The share of the clocks on the deepest floor that go backwards; none do on the first. */
const BACKWARDS_AT_MOST = 0.5;

/** The hours of a restroom's day, by its own clock. */
export const DAY_HOURS = 24;

/**
 * When its night falls, by its own clock, and how many hours of it that lasts:
 * as many before midnight as after, so that a clock going backwards tells the
 * same hours of it from the far end.
 */
export const NIGHT = { falls: 20, hours: 8 };

/** How many hours before its night, by its own clock, a drawing that hangs in it first stirs. */
export const STIRS_BEFORE = 2;

/**
 * How a restroom's clock runs: how many times too fast, how many hours of its
 * day were gone at the epoch, and whether it tells them backwards, from
 * midnight down.
 */
export type RestroomPace = {
  speedup: number;
  stoodAt: number;
  isBackwards: boolean;
};

/** A restroom, and how its clock runs. */
export type PacedRoom = InRoomOf & { pace: RestroomPace };

/** Which of a restroom's nights it is, or by day the next one: they count up from the epoch. */
export type OfNight = { night: number };

/** What a restroom's clock tells at an instant. */
export type RestroomTime = OfNight & {
  /** The hour of its day, from 0 up to `DAY_HOURS`. */
  oclock: number;
  /** The hours of its own left until that night falls, 0 through it. */
  untilNight: number;
  /** How far through that night it is, from 0 up to 1, and null by day. */
  throughNight: number | null;
};

/**
 * How the clock of the restroom `room` runs, whose word is `grain`: from 10 to
 * 32 times too fast, and the likelier backwards the deeper its floor.
 */
export function restroomPace({ n }: Room, grain: number): RestroomPace {
  const { rate, from, way } = rollWith(Rolls, pathHash(String(grain)))[
    'restroom-time'
  ];
  return {
    speedup: 10 ** (1 + rate / 2),
    stoodAt: from * DAY_HOURS,
    isBackwards: way < BACKWARDS_AT_MOST * depthOf(n),
  };
}

/** How many seconds a night takes by a clock that runs at `pace`. */
export const nightLasting = ({ speedup }: RestroomPace): number =>
  (NIGHT.hours * HOUR_MS) / 1000 / speedup;

/** `hours` as an hour of the day, from 0 up to `DAY_HOURS`. */
const ofDay = (hours: number): number =>
  ((hours % DAY_HOURS) + DAY_HOURS) % DAY_HOURS;

/** What a clock that runs at `pace` tells at `epochMs`. */
export function restroomTime(
  { speedup, stoodAt, isBackwards }: RestroomPace,
  { epochMs }: AtEpoch,
): RestroomTime {
  const hours = stoodAt + (epochMs / HOUR_MS) * speedup;
  const nights = (hours - NIGHT.falls) / DAY_HOURS;
  const fallen = Math.floor(nights);
  const since = (nights - fallen) * DAY_HOURS;
  const isNight = since < NIGHT.hours;
  return {
    oclock: ofDay(isBackwards ? -hours : hours),
    night: isNight ? fallen : fallen + 1,
    untilNight: isNight ? 0 : DAY_HOURS - since,
    throughNight: isNight ? since / NIGHT.hours : null,
  };
}

/** The first instant from `epochMs` on, in milliseconds since the epoch, that a clock that runs at `pace` tells it is `oclock`. */
export function whenItSays(
  pace: RestroomPace,
  oclock: number,
  { epochMs }: AtEpoch,
): number {
  const ahead = oclock - restroomTime(pace, { epochMs }).oclock;
  const hours = ofDay(pace.isBackwards ? -ahead : ahead);
  return epochMs + (hours / pace.speedup) * HOUR_MS;
}
