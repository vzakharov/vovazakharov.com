import { type RefObject, useCallback, useEffect, useState } from 'react';

import type { Purse } from '@/cube/shared/backend-protocol';

import type { WorldLink } from '../lib/world-link';

/** The key that opens what the player carries, by position as the walk's are. */
const KEY = 'KeyI';

/**
 * What the player carries, as `link` has it, and whether it is open. Its key
 * opens and closes it, unless `offering` says another dialog holds the body
 * still or the walk is `paused`; open, it holds the body still itself.
 */
export function useInventory(
  link: WorldLink,
  offering: RefObject<boolean>,
  paused: RefObject<boolean>,
) {
  const [opened, setOpened] = useState(false);
  const [purse, setPurse] = useState<Purse | null>(null);

  const open = useCallback(() => {
    offering.current = true;
    setPurse(link.purse());
    setOpened(true);
    // The pointer goes free, so the mouse can reach the way out.
    if (document.pointerLockElement !== null) document.exitPointerLock();
  }, [link, offering]);

  const close = useCallback(() => {
    offering.current = false;
    setOpened(false);
  }, [offering]);

  useEffect(
    () =>
      link.onChange(() => {
        setPurse(link.purse());
      }),
    [link],
  );

  useEffect(() => {
    const press = (event: KeyboardEvent): void => {
      const { code, repeat, ctrlKey, metaKey, altKey } = event;
      if (code !== KEY || repeat || ctrlKey || metaKey || altKey) return;
      if (opened) close();
      else if (!offering.current && !paused.current) open();
    };
    globalThis.addEventListener('keydown', press);
    return () => {
      globalThis.removeEventListener('keydown', press);
    };
  }, [opened, open, close, offering, paused]);

  /** Opens it holding `held`, whatever the link has: for a script. */
  const openWith = useCallback(
    (held: Purse | null) => {
      open();
      setPurse(held);
    },
    [open],
  );

  return { opened, purse, open, openWith, close };
}
