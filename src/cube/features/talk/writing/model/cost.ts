import { clamp } from '@/scene/shared/lib/ease';

import type { Heard } from '../../listening';
import type { Sign } from '../../signs';
import { decibelsOf, type Room } from './room';

/** A frame of speech in the terms signs are told apart by. */
export type Seen = {
  /** How loud the voice and the hiss are, in decibels under the speaker's loudest. */
  voice: number;
  hiss: number;
  /** How open and how far front the mouth is, 0 to 1 in the speaker's own range. */
  open: number;
  front: number;
  isDamped: boolean;
  /** Where the hiss is, in octaves. */
  place: number;
  /** Semitones over the middle of the speaker's pitch. */
  high: number;
};

const across = (hertz: number, [low, high]: readonly [number, number]) =>
  clamp((Math.log(hertz) - low) / (high - low), 0, 1);

export const seenIn = (room: Room, frame: Heard): Seen => ({
  voice: decibelsOf(frame.voicing) - room.voice,
  hiss: decibelsOf(frame.hiss) - room.hiss,
  open: across(frame.f1, room.open),
  front: across(frame.f2, room.front),
  isDamped: frame.damp > 2,
  place: Math.log2(frame.hissCentre),
  high: frame.semitones - room.middle,
});

/** By how many times 6 decibels `level` falls short of `bar`, and by how many it goes over. */
const lacking = (level: number, bar: number): number =>
  Math.max(0, bar - level) / 6;
const over = (level: number, bar: number): number => lacking(bar, level);

/** How unlike `sign` a frame is: 0 is just like it, 1 a good deal off. */
export function costOf(sign: Sign, seen: Seen): number {
  const { voice, hiss, open, front, isDamped, place } = seen;
  switch (sign.kind) {
    case 'rest': {
      return Math.max(over(voice, -26), over(hiss, -18));
    }
    case 'mouth': {
      return (
        lacking(voice, -15) +
        0.5 * over(hiss, -8) +
        1.6 * Math.abs(open - sign.open) +
        1.5 * Math.abs(front - sign.front) +
        (isDamped ? 0.35 : 0)
      );
    }
    case 'hum': {
      return (
        lacking(voice, -24) +
        0.5 * over(hiss, -10) +
        over(voice, -4) +
        1.6 * open +
        0.75 * Math.abs(front - sign.front) +
        (isDamped ? 0 : 0.35)
      );
    }
    case 'hiss': {
      return (
        lacking(hiss, -14) +
        1.3 * over(voice, -20) +
        1.1 * Math.abs(place - Math.log2(sign.hertz))
      );
    }
    case 'buzz': {
      return (
        lacking(hiss, -10) +
        lacking(voice, -20) +
        0.5 * over(voice, -8) +
        1.1 * Math.abs(place - Math.log2(sign.hertz)) +
        0.2
      );
    }
    default: {
      throw new TypeError(`Not a sign: ${String(sign satisfies never)}`);
    }
  }
}
