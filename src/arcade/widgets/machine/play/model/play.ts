import type { CanDispose, Seeded, WithText } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Lasting, Pressed } from '@/arcade/entities/game';

/** A play as it runs here, whoever's it is. */
export type Running = Lasting & CanDispose;

/** One play at a machine: its game's sentence, its seed and its presses are the play itself, to have over again to the bit. */
export type Play = Running &
  WithText &
  Seeded &
  Pressed & {
    /** Runs on by `seconds` with `input`, `PAD`'s bits, held on the panel, and paints what comes of it. */
    frame: (seconds: number, input: number, glass: Glass) => void;
    /** Whether a round has been won that the expert never got through. */
    isFeat: () => boolean;
  };

/** What a play is heard through; null for one in silence. */
export type Heard = { context: AudioContext; out: AudioNode } | null;
