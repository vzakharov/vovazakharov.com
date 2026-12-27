<<<<<<< HEAD
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
=======
import { useCallback, useEffect, useState } from 'react';
>>>>>>> origin/main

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
<<<<<<< HEAD
export function useHeld(): Held {
  useEffect(boot, []);
  return useSyncExternalStore(subscribe, heldNow, nobody);
}

/**
 * The player's account, and whether its dialog is up: opened, which holds the
 * body still by `hold`, or with a step of signing in under way. The console's
 * `cube.account()` opens it too; beside that go `cube.giveCubles(n)` and
 * `cube.resetWorld()`, which the preview's server alone does.
 */
export function useAccount(hold: (still: boolean) => void) {
  const held = useHeld();
  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => {
    hold(true);
    setIsOpen(true);
  }, [hold]);

  const close = useCallback(() => {
    hold(false);
    setIsOpen(false);
=======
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
>>>>>>> origin/main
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

<<<<<<< HEAD
  return { held, opened: isOpen || held.step.at !== 'idle', open, close };
=======
  return { held, opened, open, close };
>>>>>>> origin/main
}
