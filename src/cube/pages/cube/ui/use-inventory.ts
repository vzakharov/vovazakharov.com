import { useCallback, useEffect, useState } from 'react';

import type { Held } from '@/cube/entities/world';

import type { WorldLink } from '../lib/world-link';

/** The key that opens what the player carries, by position as the walk's are. */
const KEY = 'KeyI';

/**
 * What the player carries, as `link` has it, and whether it is open. Its key
 * opens and closes it, unless something else holds the body still, which
 * `isHeld` tells; open, it holds the body itself, by `hold`.
 */
export function useInventory(
  link: WorldLink,
  hold: (still: boolean) => void,
  isHeld: () => boolean,
) {
  const [opened, setOpened] = useState(false);
  const [held, setHeld] = useState<Held | null>(null);

  const open = useCallback(() => {
    hold(true);
    setHeld(link.purse());
    setOpened(true);
    // The pointer goes free, so the mouse can reach the way out.
    if (document.pointerLockElement !== null) document.exitPointerLock();
  }, [link, hold]);

  const close = useCallback(() => {
    hold(false);
    setOpened(false);
  }, [hold]);

  useEffect(
    () =>
      link.onChange(() => {
        setHeld(link.purse());
      }),
    [link],
  );

  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      const { code, repeat, ctrlKey, metaKey, altKey } = event;
      if (code !== KEY || repeat || ctrlKey || metaKey || altKey) return;
      if (opened) close();
      else if (!isHeld()) open();
    };
    globalThis.addEventListener('keydown', press);
    return () => {
      globalThis.removeEventListener('keydown', press);
    };
  }, [opened, open, close, isHeld]);

  /** Opens it having `having`, whatever the link has: for a script. */
  const openWith = useCallback(
    (having: Held | null) => {
      open();
      setHeld(having);
    },
    [open],
  );

  return { opened, held, open, openWith, close };
}
