import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { AtEpoch } from '@/cube/shared/lib/clock';

const Rolls = roll.struct({
  'restroom-time': roll.struct({
    rate: roll.uniform(0, 1),
    from: roll.uniform(0, 1),
  }),
});

const HOUR_MS = 3_600_000;

/** The hours of a restroom's day, by its own clock. */
export const DAY_HOURS = 24;

/** When its night falls, by its own clock, and how many hours of it that lasts. */
export const NIGHT = { falls: 20, hours: 8 };

/** How a restroom's clock runs: how many times too fast, and the hours it stood at at the epoch. */
export type RestroomPace = { speedup: number; stoodAt: number };

/** What a restroom's clock tells at an instant. */
export type RestroomTime = {
  /** The hour of its day, from 0 up to `DAY_HOURS`. */
  oclock: number;
  /** Which of its nights it is, or by day the next one: they count up from the epoch. */
  night: number;
  /** The hours of its own left until that night falls, 0 through it. */
  untilNight: number;
  /** How far through that night it is, from 0 up to 1, and null by day. */
  throughNight: number | null;
};

/** How the clock of the restroom whose room's word is `grain` runs: from 10 to 32 times too fast. */
export function restroomPace(grain: number): RestroomPace {
  const { rate, from } = rollWith(Rolls, pathHash(String(grain)))[
    'restroom-time'
  ];
  return { speedup: 10 ** (1 + rate / 2), stoodAt: from * DAY_HOURS };
}

/** What a clock that runs at `pace` tells at `epochMs`. */
export function restroomTime(
  { speedup, stoodAt }: RestroomPace,
  { epochMs }: AtEpoch,
): RestroomTime {
  const hours = stoodAt + (epochMs / HOUR_MS) * speedup;
  const nights = (hours - NIGHT.falls) / DAY_HOURS;
  const fallen = Math.floor(nights);
  const since = (nights - fallen) * DAY_HOURS;
  const isNight = since < NIGHT.hours;
  return {
    oclock: hours - Math.floor(hours / DAY_HOURS) * DAY_HOURS,
    night: isNight ? fallen : fallen + 1,
    untilNight: isNight ? 0 : DAY_HOURS - since,
    throughNight: isNight ? since / NIGHT.hours : null,
  };
}
