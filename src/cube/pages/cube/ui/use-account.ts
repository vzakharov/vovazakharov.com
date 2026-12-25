import { useEffect, useRef, useSyncExternalStore } from 'react';

import { CUBE_BACKEND, RESET_PATH } from '@/cube/shared/backend-protocol';
import { installConsole } from '@/cube/shared/console';
import {
  boot,
  type Held,
  heldNow,
  NOBODY,
  subscribe,
} from '@/cube/features/account';

import { world } from './use-world';

/** What `cube.giveCubles()` gives when asked for no count. */
const GIFT = 1000;

const nobody = (): Held => NOBODY;

/** Has the server forget all that was done in its world, and starts the page over in it. */
async function resetWorld(): Promise<void> {
  const { ok, status } = await fetch(`${CUBE_BACKEND}${RESET_PATH}`, {
    method: 'POST',
  });
  if (!ok) throw new Error(`The cube’s server answered ${status}`);
  globalThis.location.reload();
}

/**
 * The player's account on this page. The static HTML and hydration see
 * nobody; the account boots in this hook's effect.
 */
export function useHeld(): Held {
  useEffect(boot, []);
  return useSyncExternalStore(subscribe, heldNow, nobody);
}

/**
 * The player's account, and the console's `cube.account()`, calling `open` to
 * show it, with `cube.giveCubles(n)` and `cube.resetWorld()`, which the
 * preview's server alone does.
 */
export function useAccount(open: () => void): Held {
  const held = useHeld();
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });

  useEffect(() => {
    const installed = installConsole({
      giveCubles: async (count: number = GIFT) => {
        const denied = await world.ask({ do: 'free', count });
        return denied ?? world.purse()?.balance;
      },
      resetWorld,
      account: () => {
        openRef.current();
      },
    });
    return () => {
      installed.dispose();
    };
  }, []);

  return held;
}
