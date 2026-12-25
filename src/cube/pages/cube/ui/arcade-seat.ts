import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Machine, Play, Recording } from '@/arcade/widgets/machine';

import type { InRoom, Pose } from '@/cube/entities/world';
import type { Speaker } from '@/cube/features/sound';

import type { Heed } from '../lib/absorption';
import { type Leant, leantOn, UPRIGHT } from '../lib/panel-controls';
import { glidedTo, looksRather, seatAt, takenFrom } from '../lib/seat';
import type { StandingMachine } from '../lib/standing-machines';
import { bindPad, type Holding, type Pad } from './arcade-pad';
import type { Wire } from './arcade-wire';

/** What is played at a machine, null where nothing is, and by whom: how they hold its stick and button. */
type Pressing = {
  play: Play | null;
  leant: Leant;
  /** How much of the way to the glass the eye has gone. */
  glided: number;
};

/** The machine somebody plays, as its cabinet is drawn for them. */
type Played = Pressing &
  WithId & {
    /** Paints its glass as the play has it; false where there is none, and it is anybody's. */
    paint: (glass: Glass) => boolean;
  };

/** What a screen's own stick and buttons do at a machine. */
export type Leaving = Holding & {
  /** Gets up, the eye still on its way back. */
  getUp: () => void;
};

/** Somebody before a machine, or on the way there or back. */
export type Sitter = CanDispose &
  Leaving & {
    /**
     * The eye of who sits, `seconds` on, on a screen `aspect` wide per unit of
     * height; null once nobody does, the eye back where it was. A game stands
     * still for `isHeld`.
     */
    eye: (seconds: number, aspect: number, isHeld: boolean) => Pose | null;
  };

export type Seat = Sitter & {
  /** Which of `machines` a body at `pose` could sit down to, and looks at `rather` than there; null for none. */
  offered: (
    pose: Pose,
    machines: readonly StandingMachine[],
    rather?: InRoom | null,
  ) => StandingMachine | null;
  /** Sits a body at `pose` down to the machine it could, if one is there. */
  take: (pose: Pose, machines: readonly StandingMachine[]) => boolean;
  played: () => Played | null;
  /** What whoever sits attends to; null for nobody, or somebody getting up. */
  heed: () => Heed | null;
};

/** What comes of a play at a machine that had anything of the player's hands. */
export type Aftermath = {
  /** Hears of it once, as it ends or is left. */
  keep: (at: StandingMachine, play: Play) => void;
  /** What the machine then asks about its score; null for nothing. */
  recording: (at: StandingMachine, play: Play) => Recording | null;
};

/** Seconds the eye takes to a glass, and back. */
const GLIDE = 0.6;

/** Seconds a game over is left on the glass before the machine asks about its score, or is anybody's again. */
const OVER_STAYS = 3;

type Sitting = Pressing & {
  stoodAt: Pose;
  at: StandingMachine;
  /** What is held, as `PAD`'s bits. */
  bitsHeld: number;
  isLeaving: boolean;
  pad: Pad;
  /** Whether a play is wanted as soon as the machine can begin one. */
  isWanted: boolean;
  /** Whether the play has had anything of their hands. */
  isTaken: boolean;
  /** What is asked about the play's score, once it is over; null for nothing. */
  recording: Recording | null;
  /** Seconds the play has yet to run on. */
  unspent: number;
  /** Seconds since the play was over. */
  sinceOver: number;
};

/**
 * The one player's place before a machine; `machineAt` is where its games are,
 * `speaker` where they are heard, `wire` tells the world of it, null where there
 * is nobody to tell.
 */
export function seatFor(
  machineAt: (standing: StandingMachine) => Machine,
  speaker: () => Speaker | null,
  wire: Wire | null,
  { keep, recording }: Aftermath,
): Seat {
  let sitting: Sitting | null = null;

  const stop = (now: Sitting): void => {
    if (now.play === null) return;
    // One asked about was kept as that began.
    if (now.isTaken && now.recording === null) keep(now.at, now.play);
    now.play.dispose();
    [now.play, now.recording] = [null, null];
  };
  const end = (): void => {
    if (sitting !== null) wire?.letGo();
    sitting?.pad.dispose();
    if (sitting !== null) stop(sitting);
    sitting = null;
  };
  const getUp = (): void => {
    if (sitting !== null) sitting.isLeaving = true;
  };

  /** Has the score of a play whose end has been read asked about, where it is to be; false for nothing asked. */
  const isAsking = (now: Sitting): boolean => {
    if (now.recording !== null) return !now.recording.isOver();
    if (now.play === null || !now.isTaken) return false;
    now.recording = recording(now.at, now.play);
    if (now.recording === null) return false;
    keep(now.at, now.play);
    // Its tune with it; what was played is still there to be told of.
    now.play.dispose();
    return true;
  };

  /** Ends a play that is done with, and begins one that is wanted. */
  const settle = (now: Sitting): Play | null => {
    if (now.sinceOver > OVER_STAYS && !isAsking(now)) stop(now);
    if (now.play === null && now.isWanted && !now.isLeaving) {
      now.play = machineAt(now.at).play(speaker());
      now.isWanted = now.play === null;
      now.sinceOver = 0;
      now.isTaken = false;
    }
    return now.play;
  };

  const paint = (glass: Glass): boolean => {
    const play = sitting === null ? null : settle(sitting);
    if (sitting === null || play === null) return false;
    const shown = sitting.recording ?? play;
    shown.frame(sitting.unspent, sitting.bitsHeld, glass);
    sitting.unspent = 0;
    return true;
  };

  const offered: Seat['offered'] = (pose, machines, rather = null) => {
    const at = sitting === null ? takenFrom(pose, machines) : null;
    const isLookedAt =
      at === null || rather === null || looksRather(pose, at.built, rather);
    return isLookedAt ? at : null;
  };

  return {
    offered,
    take: (pose, machines) => {
      const at = offered(pose, machines);
      if (at === null) return false;
      sitting = {
        stoodAt: pose,
        at,
        glided: 0,
        isLeaving: false,
        pad: bindPad(getUp),
        bitsHeld: 0,
        leant: UPRIGHT,
        play: null,
        isWanted: true,
        isTaken: false,
        recording: null,
        unspent: 0,
        sinceOver: 0,
      };
      wire?.take(at.id, getUp);
      return true;
    },
    eye: (seconds, aspect, isHeld) => {
      if (sitting === null) return null;
      const now = sitting;
      if (now.isLeaving && now.glided === 0) {
        end();
        return null;
      }
      const step = (now.isLeaving ? -seconds : seconds) / GLIDE;
      now.glided = Math.min(1, Math.max(0, now.glided + step));
      const held = isHeld || now.isLeaving ? 0 : now.pad.read();
      // A press on a machine nobody plays is a coin in it.
      if (now.play === null && held > now.bitsHeld) now.isWanted = true;
      now.bitsHeld = held;
      now.leant = leantOn(now.leant, held, seconds);
      now.isTaken ||= now.play !== null && held !== 0;
      if (!isHeld) now.unspent += seconds;
      if (now.play?.isOver() === true) now.sinceOver += seconds;
      const seated = seatAt(now.at.built, now.stoodAt, aspect);
      return glidedTo(now.stoodAt, seated, now.glided);
    },
    getUp,
    played: () => {
      if (sitting === null) return null;
      const { at } = sitting;
      return {
        ...pick(at, 'id'),
        ...pick(sitting, 'glided', 'leant', 'play'),
        paint,
      };
    },
    heed: () => {
      if (sitting === null || sitting.isLeaving) return null;
      const { play, isTaken } = sitting;
      const isPlaying = play !== null && isTaken && !play.isOver();
      return { lives: isPlaying ? play.standing().lives : null };
    },
    hold: (bits) => {
      sitting?.pad.hold(bits);
    },
    dispose: end,
  };
}
