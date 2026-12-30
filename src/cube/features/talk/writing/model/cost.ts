import { clamp } from '@/scene/shared/lib/ease';

import type { Heard } from '../../listening';
import type { Sign } from '../../signs';
import { decibelsOf, type Loudnesses, type Room } from './room';

/** A frame of speech in the terms signs are told apart by, how loud it is being over the speaker's own loudest. */
export type Seen = Loudnesses & {
  /** How open and how far front the mouth is, 0 to 1 in the speaker's own range. */
  agape: number;
  frontal: number;
  isDamped: boolean;
  /** Where the hiss is, in octaves. */
  hissAt: number;
  /** Semitones over the middle of the speaker's pitch. */
  overMid: number;
};

const across = (hertz: number, [low, high]: readonly [number, number]) =>
  clamp((Math.log(hertz) - low) / (high - low), 0, 1);

export const seenIn = (room: Room, frame: Heard): Seen => ({
  voiced: decibelsOf(frame.voicing) - room.voiced,
  hissed: decibelsOf(frame.hiss) - room.hissed,
  agape: across(frame.f1, room.open),
  frontal: across(frame.f2, room.front),
  isDamped: frame.damp > 2,
  hissAt: Math.log2(frame.hissCentre),
  overMid: frame.semitones - room.midPitch,
});

/** By how many times 6 decibels `level` falls short of `bar`, and by how many it goes over. */
const lacking = (level: number, bar: number): number =>
  Math.max(0, bar - level) / 6;
const over = (level: number, bar: number): number => lacking(bar, level);

/** How unlike `sign` a frame is: 0 is just like it, 1 a good deal off. */
export function costOf(sign: Sign, seen: Seen): number {
  const { voiced, hissed, agape, frontal, isDamped, hissAt } = seen;
  switch (sign.kind) {
    case 'rest': {
      return Math.max(over(voiced, -26), over(hissed, -18));
    }
    case 'mouth': {
      return (
        lacking(voiced, -15) +
        0.5 * over(hissed, -8) +
        1.6 * Math.abs(agape - sign.open) +
        1.5 * Math.abs(frontal - sign.front) +
        (isDamped ? 0.35 : 0)
      );
    }
    case 'hum': {
      return (
        lacking(voiced, -24) +
        0.5 * over(hissed, -10) +
        over(voiced, -4) +
        1.6 * agape +
        0.75 * Math.abs(frontal - sign.front) +
        (isDamped ? 0 : 0.35)
      );
    }
    case 'hiss': {
      return (
        lacking(hissed, -14) +
        1.3 * over(voiced, -20) +
        1.1 * Math.abs(hissAt - Math.log2(sign.hertz))
      );
    }
    case 'buzz': {
      return (
        lacking(hissed, -10) +
        lacking(voiced, -20) +
        0.5 * over(voiced, -8) +
        1.1 * Math.abs(hissAt - Math.log2(sign.hertz)) +
        0.2
      );
    }
    default: {
      throw new TypeError(`Not a sign: ${String(sign satisfies never)}`);
    }
  }
}
