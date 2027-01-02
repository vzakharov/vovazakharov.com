import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Fed, Held } from '@/arcade/widgets/machine';

import type { Coin, Pressed, Seated } from '@/cube/shared/backend-protocol';
import type { Seats } from '@/cube/features/link';

import { machineCode } from '../../../machines';

/** What other players do at the machines in sight, and their plays run here. */
export type Watching<At extends WithId> = CanDispose & {
  /** Whether somebody else sits at machine `id`. */
  isTaken: (id: string) => boolean;
  /** Runs on what is played at `machines`; a frame calls this. */
  frame: (machines: readonly At[]) => void;
  /** Paints the glass of machine `id` as the play there has it; false where there is none to see. */
  paint: (id: string, glass: Glass) => boolean;
  /** The play at machine `id`, to be heard; null for none. */
  playAt: (id: string) => Fed | null;
};

/** How many milliseconds of a frame go on winding plays that were come upon late, all of them together. */
const WINDING = 4;

type Theirs = {
  /** What the play is thrown from; null while they only sit there, or where its beginning was not told. */
  coin: Coin | null;
  /** What was pressed before there was a game here to press it in. */
  early: Pressed;
  fed: Fed | null;
  /** When it last ran on, on this page's own clock. */
  ranAt: number;
  /** Whether it has been seen to its end, and the machine shows itself again. */
  isSeenOut: boolean;
};

const sat = (coin: Coin | null): Theirs => ({
  coin,
  early: { presses: [], until: 0 },
  fed: null,
  ranAt: performance.now(),
  isSeenOut: false,
});

/** `heldAt` tells what a machine holds, null until that has been found. */
export function watchingOf<At extends WithId>(
  { onSeated, epoch }: Seats,
  heldAt: (standing: At) => Held | null,
): Watching<At> {
  const taken = new Map<string, Theirs>();
  let era = epoch();

  const letGo = (id: string): void => {
    taken.get(id)?.fed?.dispose();
    taken.delete(id);
  };
  const letAllGo = (): void => {
    for (const id of taken.keys()) letGo(id);
  };
  /** Forgets what was told over a connection that is lost. */
  const keepUp = (): void => {
    if (era === epoch()) return;
    era = epoch();
    letAllGo();
  };
  const press = (
    { coin, fed, early }: Theirs,
    { presses, until }: Pressed,
  ): void => {
    // Told no beginning, a page can run none of it, and need not keep it.
    if (coin === null) return;
    if (fed !== null) {
      fed.feed(presses, until);
      return;
    }
    early.presses.push(...presses);
    early.until = Math.max(early.until, until);
  };
  const stop = onSeated((seated: Seated) => {
    keepUp();
    const { seat, machine: id } = seated;
    if (seat === 'refused') return;
    if (seat === 'press') {
      const theirs = taken.get(id);
      if (theirs !== undefined) press(theirs, seated);
      return;
    }
    letGo(id);
    if (seat !== 'free') taken.set(id, sat(seat === 'coin' ? seated : null));
  });

  /** The play of `theirs`, begun once the machine's game is found: null where that is another game than theirs. */
  const begun = ({ coin, early }: Theirs, standing: At): Fed | null => {
    if (coin === null) return null;
    const code = machineCode.now();
    const held = heldAt(standing);
    if (code === null || held?.text !== coin.text) return null;
    const fed = code.fedTo(held, coin.seed);
    fed.feed(early.presses, early.until);
    return fed;
  };
  const playAt = (id: string): Fed | null => {
    const theirs = taken.get(id);
    return theirs === undefined || theirs.isSeenOut ? null : theirs.fed;
  };

  return {
    isTaken: (id) => {
      keepUp();
      return taken.has(id);
    },
    frame: (machines) => {
      keepUp();
      if (taken.size === 0) return;
      const now = performance.now();
      const due = machines
        .flatMap((standing) => {
          const theirs = taken.get(standing.id);
          return theirs === undefined ? [] : [{ standing, theirs }];
        })
        // One left out of a frame is the first in the next.
        .toSorted((a, b) => a.theirs.ranAt - b.theirs.ranAt);
      for (const { standing, theirs } of due) {
        const left = now + WINDING - performance.now();
        if (left < 0) return;
        theirs.fed ??= begun(theirs, standing);
        const { fed, ranAt } = theirs;
        if (fed === null) continue;
        fed.run((now - ranAt) / 1000, left);
        theirs.ranAt = now;
        theirs.isSeenOut = fed.isOver() && fed.isCaughtUp();
      }
    },
    paint: (id, glass) => {
      const play = playAt(id);
      play?.paint(glass);
      return play !== null;
    },
    playAt,
    dispose: () => {
      stop();
      letAllGo();
    },
  };
}
