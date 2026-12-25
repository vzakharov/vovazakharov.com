import { pick } from '@/kernel/shared/lib/collections';
import type { CanDispose, WithId } from '@/kernel/shared/typings';

import type { Glass } from '@/arcade/shared/glass';
import type { Play, Turn } from '@/arcade/widgets/machine';

import type { InRoom, Pose } from '@/cube/entities/world';
import type { Wire } from '@/cube/widgets/arcade-link';

import type { Heed } from '../lib/absorption';
import { type Leant, leantOn, UPRIGHT } from '../lib/panel-controls';
import { glidedTo, looksRather, seatAt, takenFrom } from '../lib/seat';
import type { StandingMachine } from '../lib/standing-machines';
import { bindPad, type Holding, type Pad } from './arcade-pad';

/** How somebody sits at a machine. */
type Posture = {
  /** How they hold its stick and button. */
  leant: Leant;
  /** How much of the way to the glass the eye has gone. */
  glided: number;
};

/** The machine somebody plays, as its cabinet is drawn for them. */
type Played = Posture &
  WithId & {
    /** What is played at it, null where nothing is. */
    play: Play | null;
    /** Paints its glass as the play has it; false where there is none, and it is anybody's. */
    paint: (glass: Glass) => boolean;
  };

/** What a screen's own stick and buttons do at a machine. */
export type Leaving = Holding & {
  /** Gets up, the eye still on its way back; where the machine asks about a score first, once that is answered or at the next call. */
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

/** Seconds the eye takes to a glass, and back. */
const GLIDE = 0.6;

type Sitting = Posture & {
  stoodAt: Pose;
  at: StandingMachine;
  /** What is held, as `PAD`'s bits. */
  bitsHeld: number;
  isLeaving: boolean;
  /** Whether they get up as soon as the turn is over. */
  wantsUp: boolean;
  pad: Pad;
  /** Null while nothing is played. */
  turn: Turn | null;
  /** Whether a turn is wanted as soon as the machine can begin one. */
  isWanted: boolean;
  /** Seconds the turn has yet to run on. */
  unspent: number;
};

/**
 * The one player's place before a machine; `begin` begins their turn there, or
 * answers null while the machine cannot, and `wire` tells the world of it, null
 * where there is nobody to tell.
 */
export function seatFor(
  begin: (at: StandingMachine) => Turn | null,
  wire: Wire | null,
): Seat {
  let sitting: Sitting | null = null;

  const stop = (now: Sitting): void => {
    now.turn?.dispose();
    now.turn = null;
  };
  const end = (): void => {
    if (sitting !== null) wire?.letGo();
    sitting?.pad.dispose();
    if (sitting !== null) stop(sitting);
    sitting = null;
  };
  const rise = (): void => {
    if (sitting !== null) sitting.isLeaving = true;
  };
  const getUp = (): void => {
    if (sitting === null) return;
    sitting.wantsUp = true;
    if (sitting.turn?.getUp() !== false) rise();
  };

  /** Ends a turn that is done with, and begins one that is wanted. */
  const settle = (now: Sitting): Turn | null => {
    if (now.turn?.isOver() === true) {
      stop(now);
      if (now.wantsUp) rise();
    }
    if (now.turn === null && now.isWanted && !now.isLeaving) {
      now.turn = begin(now.at);
      now.isWanted = now.turn === null;
    }
    return now.turn;
  };

  const paint = (glass: Glass): boolean => {
    const turn = sitting === null ? null : settle(sitting);
    if (sitting === null || turn === null) return false;
    turn.frame(sitting.unspent, sitting.bitsHeld, glass);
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
        wantsUp: false,
        pad: bindPad(getUp),
        bitsHeld: 0,
        leant: UPRIGHT,
        turn: null,
        isWanted: true,
        unspent: 0,
      };
      wire?.take(at.id, rise);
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
      if (now.turn === null && held > now.bitsHeld) now.isWanted = true;
      now.bitsHeld = held;
      now.leant = leantOn(now.leant, held, seconds);
      if (!isHeld) now.unspent += seconds;
      const seated = seatAt(now.at.built, now.stoodAt, aspect);
      return glidedTo(now.stoodAt, seated, now.glided);
    },
    getUp,
    played: () => {
      if (sitting === null) return null;
      const { at, turn } = sitting;
      return {
        ...pick(at, 'id'),
        ...pick(sitting, 'glided', 'leant'),
        play: turn?.play ?? null,
        paint,
      };
    },
    heed: () => {
      if (sitting === null || sitting.isLeaving) return null;
      const { turn } = sitting;
      return {
        lives: turn?.isInHand() === true ? turn.play.standing().lives : null,
      };
    },
    hold: (bits) => {
      sitting?.pad.hold(bits);
    },
    dispose: end,
  };
}
