import { useCallback, useEffect, useState } from 'react';

import { CUBE_BACKEND, RESET_PATH } from '@/cube/shared/backend-protocol';
import { installConsole } from '@/cube/shared/console';
import { useHeld, world } from '@/cube/widgets/session';

/** What `cube.giveCubles()` gives when asked for no count. */
const GIFT = 1000;

/** Has the server forget all that was done in its world, and starts the page over in it. */
async function resetWorld(): Promise<void> {
  const { ok, status } = await fetch(`${CUBE_BACKEND}${RESET_PATH}`, {
    method: 'POST',
  });
  if (!ok) throw new Error(`The cube’s server answered ${status}`);
  globalThis.location.reload();
}

/**
 * The player's account and its window, open for as long as it holds the body
 * still, by `hold`; and the console's `cube.account()`, which opens it, with
 * `cube.giveCubles(n)` and `cube.resetWorld()`, which the preview's server
 * alone does.
 */
export function useAccount(hold: (still: boolean) => void) {
  const held = useHeld();
  const [opened, setOpened] = useState(false);
  const open = useCallback(() => {
    hold(true);
    setOpened(true);
  }, [hold]);
  const close = useCallback(() => {
    hold(false);
    setOpened(false);
  }, [hold]);

  useEffect(() => {
    const installed = installConsole({
      giveCubles: async (count: number = GIFT) => {
        const denied = await world.ask({ do: 'free', count });
        return denied ?? world.purse()?.balance;
      },
      resetWorld,
      account: open,
    });
    return () => {
      installed.dispose();
    };
  }, [open]);

  return { held, opened, open, close };
}
