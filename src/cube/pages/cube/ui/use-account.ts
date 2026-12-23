import { useEffect, useRef, useSyncExternalStore } from 'react';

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
 * show it, and `cube.giveCubles(n)`, which the preview's server alone grants.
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
