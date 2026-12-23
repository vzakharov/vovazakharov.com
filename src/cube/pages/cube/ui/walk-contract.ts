import type { Held, Signed, SignKind } from '@/cube/entities/world';
import type { InHand, MatchOrder, Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import type { CubeScene } from './cube-scene-contract';
import type { PillPrompt } from './pill-prompt';
import type { Deathly } from './walk-death';

/**
 * What a press of the hand does where the body stands, a sign aside, what
 * the body has just found there, or the key that runs.
 */
export type Way = 'wake' | 'climb' | 'gone' | 'run' | 'answer' | 'hang-up';

/**
 * The scene walked, which a button on screen can answer a question in, and the
 * inventory order a match in.
 */
export type Walk = CubeScene & {
  answer: (said: Said) => void;
  order: (order: MatchOrder) => void;
};

/** What a script shows by itself, which a walk or a key does otherwise. */
export type Scripted = {
  setPill: (prompt: PillPrompt | null) => void;
  setMatches: (prompt: MatchesPrompt | null) => void;
  openInventory: (held: Held | null) => void;
};

/**
 * `open` hears a press on a sign in reach; `offering` whether a dialog is open.
 * `setFloor` takes null out of doors, where no floor is underfoot; `setFree`
 * whether the body answers the controls, neither asleep nor in a scene.
 */
export type Hooks = Scripted &
  Deathly & {
    setFloor: (n: number | null) => void;
    setFailure: (error: Error) => void;
    setMissing: (missing: boolean) => void;
    setInReach: (kind: SignKind | null) => void;
    setDoor: (faced: boolean) => void;
    setWay: (way: Way | null) => void;
    setFree: (free: boolean) => void;
    /** Hears how the match in the hands is, null where there is none. */
    setMatch: (state: InHand['state'] | null) => void;
    open: (offer: Signed) => void;
    /** Hears a press that takes an account, by a player without one. */
    signIn: () => void;
    offering: () => boolean;
  };
