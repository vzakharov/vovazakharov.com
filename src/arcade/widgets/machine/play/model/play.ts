import type { CanDispose } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Lasting, Repeatable } from '@/arcade/entities/game';

/** A play as it runs here, whoever's it is. */
export type Running = Lasting & CanDispose;

/** What goes on under a machine's stick and button, on its glass. */
export type Handled = {
  /** Runs on by `seconds` with `input`, `PAD`'s bits, held on the panel, and paints what comes of it. */
  frame: (seconds: number, input: number, glass: Glass) => void;
};

/** One play at a machine, to be had over again to the bit. */
export type Play = Running &
  Handled &
  Repeatable & {
    /** Whether a round has been won that the expert never got through. */
    isFeat: () => boolean;
  };

/** What a play is heard through; null for one in silence. */
export type Heard = { context: AudioContext; out: AudioNode } | null;
