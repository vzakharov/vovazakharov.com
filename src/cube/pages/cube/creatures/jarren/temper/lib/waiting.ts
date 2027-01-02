import { keptIn } from '@/kernel/shared/cache';
import type { Ramped, Ranged } from '@/kernel/shared/typings';

import { clamp01, lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { OfNight } from '@/cube/entities/world';

import type { Cried } from '../../../scene';
import { type Bearing, posed, STOOD, toeUp } from '../../figure';

/** A wait of hers, by which of a night's it is. */
export type Wait = Ranged & OfNight & { waitNth: number };

/** How many times a second she taps a toe as she begins to wait, and as she is done with it. */
const TAPS_AT_FIRST = 1.25;
const TAPS_AT_LAST = 6;

/** Seconds before her foot begins to tap, and how long she is still for before she does something about it. */
const SETTLES = 0.7;
export const HOLDS_STILL = 0.9;

/** Seconds something she does besides takes, and there are from one to the next at the least. */
const FIDGET_TAKES = 2.4;
const FIDGETS_EVERY = 5.5;

/** What she does besides, now and then. */
const FIDGETS = ['back', 'peer', 'sigh', 'tut', 'shift', 'round'] as const;
export type Fidget = (typeof FIDGETS)[number];

const rolls = rollWith(
  roll.over(
    roll.key({ night: roll.int, nth: roll.int, turn: roll.int }),
    roll.struct({
      does: roll.pick(FIDGETS.length),
      towards: roll.pick(2),
      late: roll.uniform(0, 1),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/jarren/fidgets/${path}`),
);

/** A thing she does besides, from when on, and to which `hand` of hers. */
type Done = Ramped & { does: Fidget; hand: 1 | -1 };

/** When she taps for, in seconds into a wait so long. */
const tapsFor = (lasts: number): number => lasts - SETTLES - HOLDS_STILL;

/** How much quicker her foot gets, for her to be as quick as that by the end of a wait so long. */
const quickens = (lasts: number): number =>
  Math.log(TAPS_AT_LAST / TAPS_AT_FIRST) / tapsFor(lasts);

/** How many times she taps in a wait so long, each of them to its end. */
const tapsOf = (lasts: number): number =>
  tapsFor(lasts) <= 0
    ? 0
    : Math.round((TAPS_AT_LAST - TAPS_AT_FIRST) / quickens(lasts));

/** How many times she has tapped `into` a wait. */
function tapped(into: number, lasts: number): number {
  if (tapsOf(lasts) === 0) return 0;
  const gone = clamp01((into - SETTLES) / tapsFor(lasts));
  const quicker = TAPS_AT_LAST / TAPS_AT_FIRST;
  return (tapsOf(lasts) * (quicker ** gone - 1)) / (quicker - 1);
}

/** The seconds into a wait so long at which her toe comes down. */
function tapsIn(lasts: number): number[] {
  const count = tapsOf(lasts);
  const quicker = TAPS_AT_LAST / TAPS_AT_FIRST;
  return Array.from({ length: count }, (_, nth) => {
    const grown = 1 + ((nth + 1) * (quicker - 1)) / count;
    return SETTLES + (tapsFor(lasts) * Math.log(grown)) / Math.log(quicker);
  });
}

function fidgetsIn(wait: Wait): Done[] {
  const free = tapsFor(wait.to - wait.from) - 0.8;
  const count = Math.max(0, Math.floor(free / FIDGETS_EVERY));
  const each = free / Math.max(1, count);
  const { night, waitNth: nth } = wait;
  return Array.from({ length: count }, (_, turn): Done => {
    const { does, towards, late } = rolls.at({ night, nth, turn });
    return {
      does: FIDGETS[does] ?? 'sigh',
      hand: towards === 0 ? 1 : -1,
      from:
        wait.from +
        SETTLES +
        0.6 +
        each * turn +
        late * Math.max(0, each - FIDGET_TAKES - 0.2),
    };
  });
}

const fidgets = new WeakMap<Wait, readonly Done[]>();

/** What she does besides, all through a wait. */
export function besides(wait: Wait): readonly Done[] {
  return keptIn(fidgets, wait, fidgetsIn);
}

/** What `does` adds to her, `share` of the way through it, as far gone into as it is `deep`. */
function fidgeting(
  { does, hand }: Done,
  share: number,
  deep: number,
): Partial<Bearing> {
  const wags = Math.sin(6 * Math.PI * share);
  switch (does) {
    // Over her shoulder, at whoever is behind her.
    case 'back': {
      return {
        turn: 1.25 * hand * deep,
        twist: 0.3 * hand * deep,
        lids: 0.35 * deep,
        brow: 30 * deep,
        nod: 0.1 * deep,
      };
    }
    // Close up to what keeps her.
    case 'peer': {
      return {
        bow: 0.38 * deep,
        nod: -0.2 * deep,
        stretch: 30 * deep,
        tilt: 0.24 * hand * deep,
        hipsAhead: -70 * deep,
        brow: 34 * deep,
      };
    }
    case 'sigh': {
      return {
        nod: -0.42 * deep,
        lids: deep,
        gape: 0.3 * deep,
        hipsUp: -26 * deep,
        fly: 26 * deep * Math.max(0, Math.sin(2 * Math.PI * share)),
      };
    }
    case 'tut': {
      return {
        turn: 0.34 * wags * deep,
        lids: 0.55 * deep,
        tilt: 0.1 * hand * deep,
        swing: -46 * wags * deep,
      };
    }
    // Onto one leg and the other.
    case 'shift': {
      const sways = Math.sin(2 * Math.PI * share) * deep;
      return {
        hipsAlong: 75 * hand * sways,
        lean: -0.16 * hand * sways,
        tilt: 0.2 * hand * sways,
        swing: 60 * hand * sways,
      };
    }
    // Her head once round in a ring, eyes shut.
    case 'round': {
      const ring = 2 * Math.PI * share;
      return {
        nod: -0.34 * Math.cos(ring) * deep,
        tilt: 0.34 * hand * Math.sin(ring) * deep,
        lids: 0.8 * deep,
        swing: 50 * hand * Math.sin(ring) * deep,
      };
    }
    default: {
      throw new TypeError(`Not a fidget: ${String(does satisfies never)}`);
    }
  }
}

/** How many times round a second the eye that waits goes. */
const SPINS = 0.45;

/** How she is at second `t` of a night, kept waiting: her foot, what she does besides, and ever less patience. */
export function waiting(wait: Wait, t: number): Bearing {
  const lasts = wait.to - wait.from;
  const into = clamp01((t - wait.from) / lasts) * lasts;
  const phase = tapped(into, lasts) % 1;
  // Up, held there, and down all at once.
  const high = smoothstep(0, 0.45, phase) * (1 - smoothstep(0.82, 1, phase));
  const gone = into / lasts;
  const still = ramp(into, lasts - HOLDS_STILL, lasts - HOLDS_STILL / 2);
  /** None of it at either end of the wait, whatever she does before it and after. */
  const alive = ramp(into, 0, 0.8) * (1 - ramp(into, lasts - 0.35, lasts));
  const rounds = Math.round(SPINS * lasts);
  const held: Array<Partial<Bearing>> = besides(wait).map((done) => {
    const share = (t - done.from) / FIDGET_TAKES;
    const deep = smoothstep(0, 0.25, share) * (1 - smoothstep(0.72, 1, share));
    return deep === 0 ? {} : fidgeting(done, share, deep);
  });
  return posed(
    STOOD,
    toeUp('right', lerp(0.3, 0.2, gone) * high),
    {
      brow: 26 * gone * alive,
      nod: 0.025 * Math.sin(1.9 * into) * alive,
      hipsUp: 5 * (Math.cos(2.3 * into) - 1) * alive,
      spin: 2 * Math.PI * rounds * smoothstep(0, 1, ramp(into, 0.4, lasts)),
    },
    // Stock still, and up to her whole height.
    { hipsUp: 24 * still * alive, stretch: 20 * still * alive },
    ...held,
  );
}

/** How loud a tap is as she begins to wait, and as she is done with it. */
const SOFT = 0.16;
const HARD = 0.42;

/** What is heard of a wait. */
export const waitHeard = (wait: Wait): Cried[] => {
  const lasts = wait.to - wait.from;
  return [
    ...tapsIn(lasts).map(
      (at): Cried => ['slap', wait.from + at, lerp(SOFT, HARD, at / lasts)],
    ),
    ...besides(wait).flatMap(({ does, from }): Cried[] => {
      if (does === 'sigh') return [['huff', from + 0.7, 0.4]];
      if (does !== 'tut') return [];
      return [0.25, 0.65, 1.05].map((off) => ['tut', from + off, 0.45]);
    }),
  ];
};
