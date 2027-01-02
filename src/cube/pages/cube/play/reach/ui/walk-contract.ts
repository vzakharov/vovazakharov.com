import type { RefObject } from 'react';

import type { CarriedPen } from '@/cube/shared/backend-protocol';
import type { Held } from '@/cube/entities/ledger';
import type { Room } from '@/cube/entities/world';
import type { MatchOrder, Pressing, Said } from '@/cube/features/player';

import type { Leaving } from '../../../arcade';
import type { BoxHooks, MatchesPrompt, WithBoxOut } from '../../../matches';
import type { CubeScene } from '../../../scene';
import type { SheetHooks } from '../../sheets/index.node-safe';
import type { Turned } from '../lib/naming';
import type { PillPrompt } from './pill-prompt';
import type { ReachHooks } from './reaching';
import type { WithHeld } from './use-inventory';
import type { SaysVoice } from './voice-line';
import type { Deathly } from './walk-death';

/**
 * What a press of the hand does where the body stands, a sign aside, what
 * the body has just found there, or the key that runs.
 */
export type Way =
  | 'wake'
  | 'climb'
  | 'gone'
  | 'run'
  | 'answer'
  | 'hang-up'
  | 'play'
  | 'taken'
  | 'leave';

/** What the page can have done with what the player carries: a matchbox ordered in or out, or a `pen` looked at. */
export type Ordered = MatchOrder | { pen: CarriedPen };

/**
 * The scene walked, which a button on screen can answer a question and
 * do as a key does in, and the page order something carried in, or have the
 * sheet that is out pinned up where the player stands; at an arcade machine,
 * whose stick and button may be on screen, it can be left.
 */
export type Walk = CubeScene &
  Pressing &
  Leaving & {
    answer: (said: Said) => void;
    order: (order: Ordered) => void;
    pin: () => void;
    /** Turns another player's voice off or on again: the one the page has named, or all of them. */
    turnVoice: (what: Turned) => void;
  };

/** What must know whether a dialog stops the walk at this moment. */
export type WithHold = { isHeld: () => boolean };

/** For what opens over the walk, which has the body keep still meanwhile. */
export type WithHolding = {
  /** Holds the body still, or lets it go. */
  hold: (still: boolean) => void;
};

export type WithFree = {
  /** Whether the body answers the controls, with nothing over the walk. */
  isFree: boolean;
};

/** What has the walk do something, unless a dialog stops it. */
export type WithWalk = WithHold & { sceneRef: RefObject<Walk | null> };

/** What a player has, and which matchbox of it is in their hands. */
export type Carried = WithHeld & WithBoxOut;

/** What a script shows by itself, which a walk or a key does otherwise. */
export type Scripted = {
  setPill: (prompt: PillPrompt | null) => void;
  setMatches: (prompt: MatchesPrompt | null) => void;
  openInventory: (held: Held | null) => void;
  carry: (carried: Carried) => void;
};

export type WithSignIn = {
  /** Hears a press that takes an account, by a player without one. */
  signIn: () => void;
};

/** What a press of the hand has the page do, past what a prompt shows. */
export type Handed = WithSignIn & {
  /**
   * Has the player's sheet of paper put before them, by the place for a drawing
   * in the restroom `pinIn`, to jot on and to pin there.
   */
  jot: (pinIn: Room) => void;
};

/**
 * `offering` hears whether a dialog is open; `setFree` whether the body answers
 * the controls, neither asleep nor in a scene.
 */
export type Hooks = Scripted &
  Deathly &
  BoxHooks &
  SheetHooks &
  ReachHooks &
  Handed & {
    setFailure: (error: Error) => void;
    setMissing: (missing: boolean) => void;
    setWay: (way: Way | null) => void;
    setVoice: SaysVoice;
    setFree: (free: boolean) => void;
    offering: () => boolean;
  };
