import { pick } from '@/kernel/shared/lib/collections';

import { clamp01 } from '@/scene/shared/lib/ease';

import { SCREAM_CARRIES } from '@/cube/shared/backend-protocol';

import type { Positioned } from '../../cues';

/** Where a thing is for an ear. */
export type Bearings = Positioned & {
  /** Room sides off. */
  sidesOff: number;
};

/** Where a thing is for an ear, and what stands between the two. */
export type Reach = Bearings & {
  /** How many walls and slabs a straight line to it goes through. */
  walls: number;
};

/** How a sound carries. */
export type Law = {
  /** Its level beside the ear. */
  close: number;
  /** Room sides at which half of it is left. */
  halfAt: number;
  /** Room sides past which none of it is. */
  carries: number;
  /** The share of it a wall lets through. */
  through: number;
};

/** The share of a sound's reach over which it goes out altogether. */
const EDGE = 0.3;

/**
 * How whatever goes on sounding from a place carries. The scream crosses a
 * dozen rooms, so it is followed by ear; a revenant's step not quite three, and
 * it clears a room's hum some five seconds before the revenant reaches whoever
 * stands still.
 */
export const LAWS = {
  scream: { close: 0.85, halfAt: 2.6, carries: SCREAM_CARRIES, through: 0.87 },
  relief: { close: 0.6, halfAt: 0.9, carries: 5, through: 0.6 },
  ignition: { close: 0.7, halfAt: 0.9, carries: 5, through: 0.6 },
  fire: { close: 0.34, halfAt: 0.5, carries: 2.5, through: 0.4 },
  running: { close: 0.6, halfAt: 0.9, carries: 5, through: 0.6 },
  hiss: { close: 0.6, halfAt: 0.9, carries: 5, through: 0.5 },
  hunting: { close: 0.9, halfAt: 1.2, carries: 2.9, through: 0.6 },
  stinger: { close: 0.75, halfAt: 1.6, carries: 5, through: 0.5 },
  water: { close: 0.4, halfAt: 1, carries: 5, through: 0.6 },
  machine: { close: 0.4, halfAt: 0.45, carries: 2.6, through: 0.35 },
  tube: { close: 0.7, halfAt: 1, carries: 3.5, through: 0.4 },
  music: { close: 1, halfAt: 1.8, carries: 6, through: 0.75 },
  cry: { close: 0.9, halfAt: 0.9, carries: 5, through: 0.5 },
  voice: { close: 0.9, halfAt: 1.2, carries: 3.5, through: 0.4 },
} as const satisfies Record<string, Law>;

/** How loud what carries by `law` is at `from`. */
export const levelAt = (law: Law, { sidesOff, walls }: Reach): number =>
  (law.close / (1 + (sidesOff / law.halfAt) ** 2)) *
  law.through ** walls *
  clamp01((law.carries - sidesOff) / (EDGE * law.carries));

/** The hertz nothing is cut under, and what one wall leaves of it. */
const UNDULLED = 16_000;
const WALLED = 2600;

/** The share of the pitch each wall after the first takes down with it. */
const DULLS = 0.8;

/** Room sides of air that halve the pitch a sound still reaches. */
const AIR = 12;

/** The pitch, in hertz, above which what is at `from` is not heard. */
export const cutoffAt = ({ sidesOff, walls }: Reach): number =>
  (walls === 0 ? UNDULLED : WALLED * DULLS ** (walls - 1)) /
  (1 + sidesOff / AIR);

/** The share of it that is the rooms between answering, 0 to 1. */
const reverbAt = ({ sidesOff }: Reach): number =>
  clamp01(0.3 + 0.35 * sidesOff);

/** How a source at `from` is placed for the ear, whatever its level. */
export const placedFrom = (from: Reach) => ({
  ...pick(from, 'position'),
  dulledAt: cutoffAt(from),
  reverb: reverbAt(from),
});

/** From how far off a revenant hushes the room, in room sides, and how far down. */
const HUSHED_FROM = 2.2;
const HUSHED_TO = 0.3;

/**
 * What is left of a room's own hum and air with a revenant at `from`: nothing is
 * heard coming so much as the room is heard to stop. Not through a wall, which
 * is what tells a revenant in the room from one beside it.
 */
export const hushAt = ({ sidesOff, walls }: Reach): number =>
  walls > 0
    ? 1
    : HUSHED_TO + (1 - HUSHED_TO) * clamp01(sidesOff / HUSHED_FROM) ** 1.5;
