import type { CanDispose, Seeded, WithText } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Row } from '@/arcade/shared/table';
import type { Lasting, Pressed, Slot } from '@/arcade/entities/game';
import type { Glyphs } from '@/arcade/features/picture';

import type { Held } from './held';
import type { Trouble } from './holding';
import type { Moment } from './moment';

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

/** A machine, as whoever stands it somewhere has it. */
export type Machine = {
  /** Its game; null until that has been found, and the machine shows itself starting up. */
  held: () => Held | null;
  /**
   * Shows on the glass what it shows by itself about `moment`, which at one
   * epoch is the same for everybody. A worker paints that, so the glass is left
   * as it was, and the answer false, until the picture has come: ask again.
   * `recorded` are the scores players have put on it.
   */
  show: (moment: Moment, glass: Glass, recorded?: readonly Row[]) => boolean;
  /** Shows the game's name on the lit panel over the glass; false, as with `show`, until that has come. */
  marquee: (glass: Glass) => boolean;
  /** Has it call out to whoever passes; what comes back stops it. Silent until its game has been found. */
  call: (heard: NonNullable<Heard>, epochMs: number) => () => void;
  /** Begins a play; null until the game has been found. */
  play: (heard: Heard) => Play | null;
  /** The expert's play, which no input reaches; null until the critic has seen the game. */
  demo: (heard: Heard) => Play | null;
};

/** Where machines come from: one search for games behind them all. */
export type Machines = {
  /** The machine of `slot`, the same one each time it is asked for; `glyphs` is what it is lettered in, null for Latin. */
  at: (slot: Slot, glyphs?: Glyphs | null) => Machine;
  /** A machine that holds what `text` says. */
  saying: (text: string) => Machine | Trouble;
  /** Says which machines are wanted first, the nearest first; any other's search waits. */
  prefer: (slots: readonly Slot[]) => void;
  dispose: () => void;
};
