import type { Signed, SignKind } from '@/cube/entities/world';

import type { PillPrompt } from './pill-prompt';

/**
 * What a press of the hand does where the body stands, a sign aside, what
 * the body has just found there, or the key that runs.
 */
export type Way = 'wake' | 'climb' | 'gone' | 'run';

/**
 * `open` hears a press on a sign in reach; `offering` whether one is open.
 * `setFloor` takes null out of doors, where no floor is underfoot; `setFree`
 * whether the body answers the controls, neither asleep nor in a scene.
 */
export type Hooks = {
  setFloor: (n: number | null) => void;
  setFailure: (error: Error) => void;
  setMissing: (missing: boolean) => void;
  setInReach: (kind: SignKind | null) => void;
  setDoor: (faced: boolean) => void;
  setWay: (way: Way | null) => void;
  setPill: (prompt: PillPrompt | null) => void;
  setFree: (free: boolean) => void;
  open: (offer: Signed) => void;
  offering: () => boolean;
};
