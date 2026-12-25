import type { Held } from '@/cube/entities/ledger';
import type { Signed, SignKind } from '@/cube/entities/world';
import type { MatchOrder, Pressing, Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import type { Leaving } from './arcade-seat';
import type { CubeScene } from './cube-scene-contract';
import type { PillPrompt } from './pill-prompt';
import type { WithHeld } from './use-inventory';
import type { BoxHooks, WithBoxOut } from './use-matchboxes';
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

/**
 * The scene walked, which a button on screen can answer a question and
 * do as a key does in, and the page order a matchbox in; at an arcade machine,
 * whose stick and button may be on screen, it can be left.
 */
export type Walk = CubeScene &
  Pressing &
  Leaving & {
    answer: (said: Said) => void;
    order: (order: MatchOrder) => void;
  };

/** What a player has, and which matchbox of it is in their hands. */
export type Carried = WithHeld & WithBoxOut;

/** What a script shows by itself, which a walk or a key does otherwise. */
export type Scripted = {
  setPill: (prompt: PillPrompt | null) => void;
  setMatches: (prompt: MatchesPrompt | null) => void;
  openInventory: (held: Held | null) => void;
  carry: (carried: Carried) => void;
};

/**
 * `open` hears a press on a sign in reach; `offering` whether a dialog is open.
 * `setFloor` takes null out of doors, where no floor is underfoot; `setFree`
 * whether the body answers the controls, neither asleep nor in a scene.
 */
export type Hooks = Scripted &
  Deathly &
  BoxHooks & {
    setFloor: (n: number | null) => void;
    setFailure: (error: Error) => void;
    setMissing: (missing: boolean) => void;
    setInReach: (kind: SignKind | null) => void;
    setDoor: (faced: boolean) => void;
    setWay: (way: Way | null) => void;
    setFree: (free: boolean) => void;
    open: (offer: Signed) => void;
    /** Hears a press that takes an account, by a player without one. */
    signIn: () => void;
    offering: () => boolean;
  };
