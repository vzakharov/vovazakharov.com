import type { CanDispose, Seeded } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Lasting, Pressed, Slot, Verdict } from '@/arcade/entities/game';
import type { Glyphs } from '@/arcade/features/picture';

import type { Cast, Holding, Trouble } from './holding';

/** One play at a machine: its seed and its presses are the play itself, to have over again to the bit. */
export type Play = Lasting &
  Seeded &
  Pressed &
  CanDispose & {
    /** Runs on by `seconds` with `input`, `PAD`'s bits, held on the panel, and paints what comes of it. */
    frame: (seconds: number, input: number, glass: Glass) => void;
    /** Whether a round has been won that the expert never got through. */
    isFeat: () => boolean;
  };

/** What a machine was found to hold, and all that shows it and sounds it. */
export type Held = Holding & {
  /** What the critic made of it; null until it has played it. */
  verdict: Verdict | null;
  /** What it made of each act and of what is behind its doors; none until then. */
  verdicts: ReadonlyMap<Cast, Verdict>;
};

/** What a play is heard through; null for one in silence. */
export type Heard = { context: AudioContext; out: AudioNode } | null;

/** A machine, as whoever stands it somewhere has it. */
export type Machine = {
  /** Its game; null until that has been found, and the machine shows itself starting up. */
  held: () => Held | null;
  /** Paints the glass as whoever passes at `epochMs` sees it, which is the same for everybody. */
  show: (epochMs: number, glass: Glass) => void;
  /** When what it shows at `epochMs` last came round to its title; null until its game has been found. */
  turnedAt: (epochMs: number) => number | null;
  /** Paints the lit panel over the glass: the game's name; dark until it has been found. */
  marquee: (glass: Glass) => void;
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
