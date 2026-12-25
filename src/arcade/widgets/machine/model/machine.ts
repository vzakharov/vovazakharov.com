import type { Glass } from '@/arcade/shared/glass';

/** Which game a machine holds: a decimal number, and how far from any known game it is asked to be, from 0 to 1. */
export type Slot = { number: string; strangeness: number };

/** One person's play at a machine, seen and heard by them alone. */
export type Play = {
  /** Runs on by `seconds` with `input`, `PAD`'s bits, held on the panel, and paints what comes of it. */
  frame: (seconds: number, input: number, glass: Glass) => void;
  /** Whether it has ended, and the machine is anybody's again. */
  isOver: () => boolean;
  dispose: () => void;
};

/** A machine, as whoever stands it somewhere has it. */
export type Machine = {
  slot: Slot;
  /** Whether its game has been found; until then it shows itself starting up. */
  isReady: () => boolean;
  /** Paints the glass as whoever passes at `epochMs` sees it, which is the same for everybody. */
  show: (epochMs: number, glass: Glass) => void;
  /** Paints the lit panel over the glass: the game's name; dark until it has been found. */
  marquee: (glass: Glass) => void;
  /** Has it call out to whoever passes; what comes back stops it. Silent until its game has been found. */
  call: (context: AudioContext, out: AudioNode, epochMs: number) => () => void;
  /** Begins a play; null until the game has been found. `context` is null for a play in silence. */
  play: (context: AudioContext | null, out: AudioNode | null) => Play | null;
};

/** Where machines come from: one search for games behind them all. */
export type Machines = {
  /** The machine of `slot`, the same one each time it is asked for. */
  at: (slot: Slot) => Machine;
  /** Says which machines are wanted first, the nearest first; any other's search waits. */
  prefer: (slots: readonly Slot[]) => void;
  dispose: () => void;
};
