<<<<<<< HEAD
import type { Held } from '@/cube/entities/ledger';
import type { Signed, SignKind } from '@/cube/entities/world';
=======
import type { CarriedPen } from '@/cube/shared/backend-protocol';
import type { Held, Room, Signed, SignKind } from '@/cube/entities/world';
>>>>>>> origin/main
import type { MatchOrder, Pressing, Said } from '@/cube/features/player';

import type { MatchesPrompt } from '../lib/matches-prompt';
import type { Leaving } from './arcade-seat';
import type { CubeScene } from './cube-scene-contract';
import type { PillPrompt } from './pill-prompt';
import type { WithHeld } from './use-inventory';
import type { BoxHooks, WithBoxOut } from './use-matchboxes';
import type { Deathly } from './walk-death';
import type { SheetHooks } from './walk-sheet';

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
<<<<<<< HEAD
 * do as a key does in, and the page order a matchbox in; at an arcade machine,
 * whose stick and button may be on screen, it can be left.
=======
 * do as a key does in, and the page order something carried in, or have the
 * sheet that is out pinned up where the player stands.
>>>>>>> origin/main
 */
export type Walk = CubeScene &
  Pressing &
  Leaving & {
    answer: (said: Said) => void;
    order: (order: Ordered) => void;
    pin: () => void;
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

/** What a press of the hand has the page do, past what a prompt shows. */
export type Handed = {
  /** Hears a press that takes an account, by a player without one. */
  signIn: () => void;
  /**
   * Has the player's sheet of paper put before them, by the place for a drawing
   * in the restroom `pinIn`, to jot on and to pin there.
   */
  jot: (pinIn: Room) => void;
};

/**
 * `open` hears a press on a sign in reach; `offering` whether a dialog is open.
 * `setFloor` takes null out of doors, where no floor is underfoot; `setFree`
 * whether the body answers the controls, neither asleep nor in a scene.
 */
export type Hooks = Scripted &
  Deathly &
  BoxHooks &
  SheetHooks &
  Handed & {
    setFloor: (n: number | null) => void;
    setFailure: (error: Error) => void;
    setMissing: (missing: boolean) => void;
    setInReach: (kind: SignKind | null) => void;
    setDoor: (faced: boolean) => void;
    setWay: (way: Way | null) => void;
    setFree: (free: boolean) => void;
    open: (offer: Signed) => void;
    offering: () => boolean;
  };
