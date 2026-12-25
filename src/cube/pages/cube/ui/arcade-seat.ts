import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Machine, Play, Slot } from '@/arcade/widgets/machine';

import type { Pose } from '@/cube/entities/world';

import { glidedTo, seatAt, takenFrom } from '../lib/seat';
import type { StandingMachine } from '../lib/standing-machines';
import { bindPad, type Pad } from './arcade-pad';

/** Where a play is heard, null until the page may sound. */
export type Speaker = { context: AudioContext; out: AudioNode };

/** The machine somebody plays, as its cabinet is drawn for them. */
export type Played = WithId & {
  held: number;
  /** Paints its glass as the play has it; false where there is none, and it is anybody's. */
  paint: (glass: Glass) => boolean;
};

/** What a screen's own stick and buttons do at a machine. */
export type Leaving = {
  /** Gets up, the eye still on its way back. */
  leave: () => void;
  /** Holds `bits`, `PAD`'s, for the stick and the button on screen. */
  hold: (bits: number) => void;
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
  /** Whether a body at `pose` could sit down to one of `machines`. */
  isOffered: (pose: Pose, machines: readonly StandingMachine[]) => boolean;
  /** Sits a body at `pose` down to the machine it could, if one is there. */
  take: (pose: Pose, machines: readonly StandingMachine[]) => boolean;
  played: () => Played | null;
};

/** Seconds the eye takes to a glass, and back. */
const GLIDE = 0.6;

/** Seconds a game over is left on the glass before the machine is anybody's again. */
const OVER_STAYS = 3;

type Sitting = {
  from: Pose;
  at: StandingMachine;
  /** How much of the way to the glass the eye has gone. */
  share: number;
  isLeaving: boolean;
  pad: Pad;
  held: number;
  play: Play | null;
  /** Whether a play is wanted as soon as the machine can begin one. */
  isWanted: boolean;
  /** Seconds the play has yet to run on. */
  due: number;
  /** Seconds since the play was over. */
  over: number;
};

/** The one player's place before a machine; `machineAt` is where its games are, `speaker` where they are heard. */
export function seatFor(
  machineAt: (slot: Slot) => Machine,
  speaker: () => Speaker | null,
): Seat {
  let sitting: Sitting | null = null;

  const end = (): void => {
    sitting?.pad.dispose();
    sitting?.play?.dispose();
    sitting = null;
  };
  const leave = (): void => {
    if (sitting !== null) sitting.isLeaving = true;
  };

  /** Ends a play whose end has been read, and begins one that is wanted. */
  const settle = (now: Sitting): Play | null => {
    if (now.play !== null && now.over > OVER_STAYS) {
      now.play.dispose();
      now.play = null;
    }
    if (now.play === null && now.isWanted && !now.isLeaving) {
      const { context = null, out = null } = speaker() ?? {};
      now.play = machineAt(now.at.slot).play(context, out);
      now.isWanted = now.play === null;
      now.over = 0;
    }
    return now.play;
  };

  const paint = (glass: Glass): boolean => {
    const play = sitting === null ? null : settle(sitting);
    if (sitting === null || play === null) return false;
    play.frame(sitting.due, sitting.held, glass);
    sitting.due = 0;
    return true;
  };

  return {
    isOffered: (pose, machines) =>
      sitting === null && takenFrom(pose, machines) !== null,
    take: (pose, machines) => {
      const at = sitting === null ? takenFrom(pose, machines) : null;
      if (at === null) return false;
      sitting = {
        from: pose,
        at,
        share: 0,
        isLeaving: false,
        pad: bindPad(leave),
        held: 0,
        play: null,
        isWanted: true,
        due: 0,
        over: 0,
      };
      return true;
    },
    eye: (seconds, aspect, isHeld) => {
      if (sitting === null) return null;
      const now = sitting;
      if (now.isLeaving && now.share === 0) {
        end();
        return null;
      }
      const step = (now.isLeaving ? -seconds : seconds) / GLIDE;
      now.share = Math.min(1, Math.max(0, now.share + step));
      const held = isHeld || now.isLeaving ? 0 : now.pad.read();
      // A press on a machine nobody plays is a coin in it.
      if (now.play === null && held > now.held) now.isWanted = true;
      now.held = held;
      if (!isHeld) now.due += seconds;
      if (now.play?.isOver() === true) now.over += seconds;
      const seated = seatAt(now.at.cabinet, now.from, aspect);
      return glidedTo(now.from, seated, now.share);
    },
    leave,
    played: () => {
      if (sitting === null) return null;
      const { at, held } = sitting;
      return { ...pick(at, 'id'), held, paint };
    },
    hold: (bits) => {
      sitting?.pad.hold(bits);
    },
    dispose: end,
  };
}
