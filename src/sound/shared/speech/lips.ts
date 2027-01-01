import type { Timed } from '@/kernel/shared/typings';

import type { Line } from './line';
import { FRAME_SECONDS, trackOf } from './track';
import type { Voice } from './voice';

/** A mouth saying a line: the `seconds` that takes, and how far open it is at each of them, 0 shut and 1 wide. */
export type Lips = Timed & { openAt: (seconds: number) => number };

/** Seconds between two looks at the mouth, which is as fast as lips go. */
const LOOKS = 0.04;

/** Where the first resonance, in hertz for a throat of size 1, has the jaw up and where down. */
const JAW = { up: 260, down: 720 };

/** The mouth `uttering` of the same line and voice is heard from. */
export function lipsOf(line: Line, voice: Voice): Lips {
  const { ticks, curves } = trackOf(line, voice);
  const seconds = ticks * FRAME_SECONDS;
  const opens = Array.from({ length: Math.ceil(seconds / LOOKS) }, (_, nth) => {
    const tick = Math.round((nth * LOOKS) / FRAME_SECONDS);
    const loud = (curves.voicing[tick] ?? 0) + (curves.breath[tick] ?? 0);
    const jaw = (curves.f1[tick] ?? 0) / voice.tract - JAW.up;
    const low = Math.max(0.15, jaw / (JAW.down - JAW.up));
    return Math.min(1, low) * Math.min(1, 1.5 * loud);
  });
  return {
    seconds,
    openAt: (at) => {
      const look = at / LOOKS;
      const nth = Math.floor(look);
      const [from, to] = [opens[nth] ?? 0, opens[nth + 1] ?? 0];
      return from + (to - from) * (look - nth);
    },
  };
}
