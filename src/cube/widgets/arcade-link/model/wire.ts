import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose } from '@/kernel/shared/typings';

import {
  type AtMachine,
  LONGEST_PLAY,
  MOST_AT_ONCE,
} from '@/cube/shared/backend-protocol';
import type { Seats } from '@/cube/features/link';

import type { Playing } from './playing';

/**
 * What tells the world what this page's player does at a machine. The player
 * waits for no answer, and plays on where the world is out of reach; what it
 * missed it is told once it is back.
 */
export type Wire = CanDispose & {
  /** They sit down to `machine`; `refused` hears that somebody else sits there. */
  take: (machine: string, refused: () => void) => void;
  /**
   * Tells of `play` as far as it has come, null while there is none. Called
   * every frame, the body's own move told of before it, for the world lets
   * nobody sit in a room they are not in.
   */
  tell: (play: Playing | null) => void;
  /** They get up. */
  letGo: () => void;
};

/** Milliseconds between two words of a play, which share `SOCKET_LIMITS.messages` with the player's moves. */
const EVERY = 200;

/** How many milliseconds after they sat down a player may still be sent off for somebody who was there first. */
const FRESH = 1500;

/** What the world has been told of a play. */
type Said = {
  of: Playing;
  /** How many of its presses, up to which of its ticks, and when that was. */
  sent: number;
  upTo: number;
  saidAt: number;
};

type Sitting = AtMachine & {
  refused: () => void;
  satAt: number;
  /** Whether the world has yet to hear of it, has, or has said no. */
  claim: 'unsaid' | 'said' | 'refused';
  said: Said | null;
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
  const letGo = (): void => {
    if (sitting?.claim === 'said') sit({ seat: 'leave' });
    sitting = null;
  };

  /** Tells of what has come of the play since what was `said`, however much that is. */
  const goOn = (said: Said): void => {
    const play = said.of;
    const ran = Math.min(LONGEST_PLAY, play.ticks());
    while (said.upTo < ran) {
      const presses = play.presses.slice(said.sent, said.sent + MOST_AT_ONCE);
      const isAll = said.sent + presses.length === play.presses.length;
      const until = isAll ? ran : said.upTo;
      if (!sit({ seat: 'press', presses, until })) return;
      said.sent += presses.length;
      said.upTo = until;
    }
  };

  return {
    take: (machine, refused) => {
      letGo();
      const satAt = performance.now();
      sitting = { machine, refused, satAt, claim: 'unsaid', said: null };
    },
    tell: (play) => {
      if (sitting === null) return;
      if (era !== epoch()) {
        era = epoch();
        [sitting.claim, sitting.said] = ['unsaid', null];
      }
      if (sitting.claim === 'unsaid') {
        const { machine } = sitting;
        if (!sit({ seat: 'take', machine })) return;
        [sitting.claim, sitting.said] = ['said', null];
      }
      if (sitting.claim === 'refused' || play === null) return;
      if (sitting.said?.of !== play) {
        if (!sit({ seat: 'coin', ...pick(play, 'seed', 'text') })) return;
        sitting.said = { of: play, sent: 0, upTo: 0, saidAt: -Infinity };
      }
      const { said } = sitting;
      const now = performance.now();
      if (now - said.saidAt < EVERY) return;
      said.saidAt = now;
      goOn(said);
    },
    letGo,
    dispose: () => {
      letGo();
      stop();
    },
  };
}
