import type { CanDispose } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Row } from '@/arcade/shared/scores';
import type { Slot } from '@/arcade/entities/game';
import type { Glyphs } from '@/arcade/features/picture';

import type { Moment } from '../../asks';
import type { Held, Trouble } from '../../holding';
import type { Heard, Play, Playing } from '../../play';

/** A machine, as whoever stands it somewhere has it. */
export type Machine = {
  /** Its game; null until that has been found, and the machine shows itself starting up. */
  held: () => Held | null;
  /**
   * Shows on the glass what it shows by itself about `moment`, which at one
   * epoch is the same for everybody. A worker paints that, so the glass is left
   * as it was, and the answer false, until the picture has come: ask again.
   * `recorded` are the scores players have put on it. Where a worker never
   * came, as when a deploy takes its script from under an open page, every
   * machine shows that it is out of order.
   */
  show: (moment: Moment, glass: Glass, recorded?: readonly Row[]) => boolean;
  /** Shows the game's name on the lit panel over the glass; false, as with `show`, until that has come. */
  marquee: (glass: Glass) => boolean;
  /** Has it call out to whoever passes; what comes back stops it. Silent until its game has been found. */
  call: (heard: NonNullable<Heard>, epochMs: number) => () => void;
  /** Begins a play; null until the game has been found. */
  play: (heard: Heard) => Play | null;
  /** The expert's play, which no input reaches; null until the critic has seen the game. */
  demo: (heard: Heard) => Playing | null;
};

/** Where machines come from: one search for games behind them all. */
export type Machines = CanDispose & {
  /** The machine of `slot`, the same one each time it is asked for; `glyphs` is what it is lettered in, null for Latin. */
  at: (slot: Slot, glyphs?: Glyphs | null) => Machine;
  /** A machine that holds what `text` says. */
  saying: (text: string) => Machine | Trouble;
  /**
   * Says whose games are wanted, the nearest first, whether or not anybody has
   * asked for them yet: they are looked for one at a time, in that order, and
   * before any other. A page may call this whenever the order changes.
   */
  seek: (slots: readonly Slot[]) => void;
};
