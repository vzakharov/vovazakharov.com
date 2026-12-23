import { clamp01 } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/gpu/shared/view';

/** A place from the head, in room sides: x to its right, y up, z behind it. */
export type Positioned = { position: Vec3 };

/** Where a thing is for an ear. */
export type Bearings = Positioned & {
  /** Room sides off. */
  away: number;
};

/** Where a thing is for an ear, and what stands between the two. */
export type Reach = Bearings & {
  /** How many walls and slabs a straight line to it goes through. */
  walls: number;
};

/** How a sound carries. */
type Law = {
  /** Its level beside the ear. */
  close: number;
  /** Room sides at which half of it is left. */
  half: number;
  /** Room sides past which none of it is. */
  reach: number;
  /** The share of it a wall lets through. */
  through: number;
};

/** The share of a sound's reach over which it goes out altogether. */
const EDGE = 0.3;

/**
 * How each thing about a body or a shower carries. The scream crosses a dozen
 * rooms, so it is followed by ear; a hunter's step two and a half, which at
 * the hunter's pace is some seven seconds' notice to whoever stands still and
 * half a minute's to whoever walks away.
 */
export const LAWS = {
  scream: { close: 0.85, half: 1.7, reach: 12, through: 0.82 },
  relief: { close: 0.6, half: 0.9, reach: 5, through: 0.6 },
  ignition: { close: 0.7, half: 0.9, reach: 5, through: 0.6 },
  fire: { close: 0.34, half: 0.5, reach: 2.5, through: 0.4 },
  running: { close: 0.6, half: 0.9, reach: 5, through: 0.6 },
  hiss: { close: 0.6, half: 0.9, reach: 5, through: 0.5 },
  hunting: { close: 0.9, half: 0.8, reach: 2.6, through: 0.5 },
  stinger: { close: 0.75, half: 1.6, reach: 5, through: 0.5 },
  water: { close: 0.4, half: 1, reach: 5, through: 0.6 },
} as const satisfies Record<string, Law>;

/** How loud what carries by `law` is at `from`. */
export const levelAt = (law: Law, { away, walls }: Reach): number =>
  (law.close / (1 + (away / law.half) ** 2)) *
  law.through ** walls *
  clamp01((law.reach - away) / (EDGE * law.reach));

/** The hertz nothing is cut under, and what one wall leaves of it. */
const UNDULLED = 16_000;
const WALLED = 2600;

/** The share of the pitch each wall after the first takes down with it. */
const DULLS = 0.6;

/** Room sides of air that halve the pitch a sound still reaches. */
const AIR = 6;

/** The pitch, in hertz, above which what is at `from` is not heard. */
export const cutoffAt = ({ away, walls }: Reach): number =>
  (walls === 0 ? UNDULLED : WALLED * DULLS ** (walls - 1)) / (1 + away / AIR);

/** The share of it that is the rooms between answering, 0 to 1. */
export const reverbAt = ({ away }: Reach): number => clamp01(0.3 + 0.35 * away);

/** From how far off a hunter hushes the room, in room sides, and how far down. */
const HUSHED_FROM = 2.2;
const HUSHED_TO = 0.3;

/**
 * What is left of a room's own hum and air with a hunter at `from`: nothing is
 * heard coming so much as the room is heard to stop. Not through a wall, which
 * is what tells a hunter in the room from one beside it.
 */
export const hushAt = ({ away, walls }: Reach): number =>
  walls > 0
    ? 1
    : HUSHED_TO + (1 - HUSHED_TO) * clamp01(away / HUSHED_FROM) ** 1.5;
