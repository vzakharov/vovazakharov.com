import type { CanDispose } from '@/kernel/shared/typings';

import { PAD } from '@/arcade/entities/game';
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

/** Seconds a play that is lost is on the glass before the button has the machine go on from it. */
const SEEN = 1;

/** One player's turn at a machine: a play, and what the machine then asks about its score. */
export type Turn = Passing &
  CanDispose &
  Readonly<WithPlay> & {
    /** Whether the play is on, and has had anything of their hands. */
    isInHand: () => boolean;
    /**
     * They get up; answers whether nothing keeps them. Where the machine has yet
     * to ask about their score it asks now, their play ended by it, and they are
     * free to go once the turn is over, or if they get up again.
     */
    getUp: () => boolean;
  };

/** Has `play` had by one player, `picture` being the glass its score is asked about on. */
export function turnOf(
  { play, picture }: WithPicture & WithPlay,
  { hear, offer }: Aftermath,
): Turn {
  let isTaken = false;
  let isHeard = false;
  let isSpent = false;
  let recording: Passing | null = null;
  /** Seconds since the play was lost. */
  let sinceLost = 0;
  /** What was held a frame ago. */
  let held = 0;

  /** Ends the play, its tune with it: what was played is still there to be told of. */
  const end = (): void => {
    if (isTaken && !isHeard) hear();
    isHeard = true;
    play.dispose();
  };
  /** Asks what there is to ask about the score, or has the turn over. */
  const ask = (): void => {
    const offered = isTaken ? offer() : null;
    isSpent = offered === null;
    if (offered === null) return;
    end();
    recording = recordingOf(picture, play.standing().score, offered);
  };
  const goOn = (seconds: number, input: number): void => {
    const isPressed = (input & ~held & PAD.button) !== 0;
    held = input;
    if (isSpent || recording !== null || !play.isLost()) return;
    sinceLost += seconds;
    if (play.isOver() || (isPressed && sinceLost > SEEN)) ask();
  };

  return {
    play,
    isInHand: () => isTaken && recording === null && !play.isOver(),
    getUp: () => {
      if (isSpent || recording !== null) return true;
      ask();
      return isSpent;
    },
    frame: (seconds, input, glass) => {
      isTaken ||= input !== 0;
      goOn(seconds, input);
      (recording ?? play).frame(seconds, input, glass);
    },
    isOver: () => isSpent || recording?.isOver() === true,
    dispose: end,
  };
}
