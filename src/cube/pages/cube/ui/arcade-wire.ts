import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import type { Play } from '@/arcade/widgets/machine';

import { LONGEST_PLAY, MOST_AT_ONCE } from '@/cube/shared/backend-protocol';

import type { Seats } from './world';

/**
 * What tells the world what this page's player does at a machine. The player
 * waits for no answer, and plays on where the world is out of reach; what it
 * missed it is told once it is back.
 */
export type Wire = CanDispose & {
  /** They sit down to `machine`; `refused` hears that somebody else sits there. */
  take: (machine: string, refused: () => void) => void;
  /**
   * Tells of `play`, of the game `text` says, as far as it has come; both null
   * while there is none. Called every frame, the body's own move told of
   * before it, for the world lets nobody sit in a room they are not in.
   */
  tell: (play: Play | null, text: string | null) => void;
  /** They get up. */
  leave: () => void;
};

/** Milliseconds between two words of a play: five a second, of the thirty a socket takes, poses counted. */
const EVERY = 200;

/** How many milliseconds after they sat down a player may still be sent off for somebody who was there first. */
const FRESH = 1500;

/** What the world has been told of a play. */
type Told = { play: Play; presses: number; until: number; at: number };

type Sitting = {
  machine: string;
  refused: () => void;
  satAt: number;
  /** Whether the world has yet to hear of it, has, or has said no. */
  claim: 'unsaid' | 'said' | 'refused';
  told: Told | null;
};

export function wireTo({ sit, onSeated, epoch }: Seats): Wire {
  let sitting: Sitting | null = null;
  let era = epoch();

  const stop = onSeated(({ seat, machine }) => {
    if (sitting?.machine !== machine) return;
    if (seat === 'free' && sitting.claim === 'refused') {
      sitting.claim = 'unsaid';
    }
    if (seat !== 'refused') return;
    sitting.claim = 'refused';
    // A play under way goes on, seen by nobody: whoever has the machine now
    // may be this very page, by the connection it lost.
    if (performance.now() - sitting.satAt < FRESH) sitting.refused();
  });
  const leave = (): void => {
    if (sitting?.claim === 'said') sit({ seat: 'leave' });
    sitting = null;
  };

  /** Tells of what has come of `told` since, however much that is. */
  const goOn = (told: Told): void => {
    const { play } = told;
    const until = Math.min(LONGEST_PLAY, play.ticks());
    while (told.until < until) {
      const presses = play.presses.slice(
        told.presses,
        told.presses + MOST_AT_ONCE,
      );
      const isAll = told.presses + presses.length === play.presses.length;
      const upTo = isAll ? until : told.until;
      if (!sit({ seat: 'press', presses, until: upTo })) return;
      told.presses += presses.length;
      told.until = upTo;
    }
  };

  return {
    take: (machine, refused) => {
      leave();
      const satAt = performance.now();
      sitting = { machine, refused, satAt, claim: 'unsaid', told: null };
    },
    tell: (play, text) => {
      if (sitting === null) return;
      if (era !== epoch()) {
        era = epoch();
        [sitting.claim, sitting.told] = ['unsaid', null];
      }
      if (sitting.claim === 'unsaid') {
        const { machine } = sitting;
        if (!sit({ seat: 'take', machine })) return;
        [sitting.claim, sitting.told] = ['said', null];
      }
      if (sitting.claim === 'refused' || play === null || text === null) return;
      if (sitting.told?.play !== play) {
        if (!sit({ seat: 'coin', ...pick(play, 'seed'), text })) return;
        sitting.told = { play, presses: 0, until: 0, at: -Infinity };
      }
      const { told } = sitting;
      const now = performance.now();
      if (now - told.at < EVERY) return;
      told.at = now;
      goOn(told);
    },
    leave,
    dispose: () => {
      leave();
      stop();
    },
  };
}
