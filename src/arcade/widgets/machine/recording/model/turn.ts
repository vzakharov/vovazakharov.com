import type { CanDispose } from '@/kernel/shared/typings';

import type { WithPicture } from '@/arcade/features/picture';

import type { WithPlay } from '../../play';
import { type Offer, type Passing, recordingOf } from './recording';

/** What comes of a play that had anything of its player's hands. */
export type Aftermath = {
  /** Hears of it once, as it ends or is left. */
  hear: () => void;
  /** What the machine then asks about its score; null for nothing. */
  offer: () => Offer | null;
};

type Beginning = WithPicture &
  WithPlay & {
    /** Seconds a play that is over is left on the glass before anything is asked about it, or the turn ends. */
    lingers: number;
  };

/** One player's turn at a machine: a play, and what the machine then asks about its score. */
export type Turn = Passing &
  CanDispose &
  Readonly<WithPlay> & {
    /** Whether the play is on, and has had anything of their hands. */
    isInHand: () => boolean;
  };

/** Has `play` had by one player, `picture` being the glass its score is asked about on. */
export function turnOf(
  { play, picture, lingers }: Beginning,
  { hear, offer }: Aftermath,
): Turn {
  let isTaken = false;
  let isHeard = false;
  let isSpent = false;
  let recording: Passing | null = null;
  /** Seconds since the play was over. */
  let sinceOver = 0;

  /** Ends the play, its tune with it: what was played is still there to be told of. */
  const end = (): void => {
    if (isTaken && !isHeard) hear();
    isHeard = true;
    play.dispose();
  };
  const goOn = (seconds: number): void => {
    if (recording !== null || !play.isOver()) return;
    sinceOver += seconds;
    if (sinceOver < lingers) return;
    const offered = isTaken ? offer() : null;
    isSpent = offered === null;
    if (offered === null) return;
    end();
    recording = recordingOf(picture, play.standing().score, offered);
  };

  return {
    play,
    isInHand: () => isTaken && !play.isOver(),
    frame: (seconds, input, glass) => {
      isTaken ||= input !== 0;
      goOn(seconds);
      (recording ?? play).frame(seconds, input, glass);
    },
    isOver: () => isSpent || recording?.isOver() === true,
    dispose: end,
  };
}
