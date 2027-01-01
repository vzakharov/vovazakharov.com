import type { Ranged } from '@/kernel/shared/typings';

import { clamp, ramp } from '@/scene/shared/lib/ease';

/** How full of water the mug is, 0 to 1. */
export type Filled = { brimful: number };

/** Seconds each thing it does takes, wherever it does it. */
export const TAKES = {
  /** At a basin, the tap held down until that runs over into it. */
  fill: 86,
  /** At a door, whoever is behind it asked whether they are thirsty. */
  knock: 98,
  /** Leaning over for whoever may come in to drink from. */
  offer: 92,
  /** The cat drinks it up, since nobody else will. */
  drink: 84,
  /** Down the drain. */
  pour: 48,
  /** Under the hand dryer. */
  dry: 66,
  /** Round a door, or out of a room. */
  peek: 24,
  /** The cat tries to get out. */
  escape: 62,
  nap: 80,
} as const;

/** What it does where it stands. */
export type Doing = keyof typeof TAKES;

/** Something it does, `from` when `to` when in seconds since dusk. */
export type Deed = Ranged & {
  does: Doing;
  /** Which of all its deeds of the night it is. */
  inOrder: number;
};

/** The seconds into each deed at which what happens to the water happens. */
export const FILLING = { opens: 7, brims: 28, over: 34, shuts: 60, still: 64 };
export const POURS = { from: 12, to: 25 };
export const LAPPED_UP = { first: 8, every: 5.2, count: 9 };

/** How full the mug is `into` seconds of doing a thing, `before` as it began. */
export function fullIn(does: Doing, into: number, before: number): number {
  if (does === 'fill') {
    return Math.max(before, ramp(into, FILLING.over, FILLING.shuts + 1.5));
  }
  if (does === 'pour') return before * (1 - ramp(into, POURS.from, POURS.to));
  if (does === 'drink') {
    const { first, every, count } = LAPPED_UP;
    const turns = clamp((into - first) / every, 0, count);
    const laps = Math.floor(turns);
    return before * (1 - (laps + ramp(turns - laps, 0.15, 0.85)) / count);
  }
  return before;
}
