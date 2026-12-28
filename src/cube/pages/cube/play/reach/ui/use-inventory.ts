import { useCallback, useEffect, useState } from 'react';

import type { Held } from '@/cube/entities/ledger';
import { useTold } from '@/cube/widgets/session';

/** The key that opens what the player carries, by position as the walk's are. */
const KEY = 'KeyI';

/** What the signed-in player has; null while nobody is signed in. */
export type WithHeld = { held: Held | null };

/**
 * What the player carries, and whether it is open. Its key opens and closes
 * it, unless something else holds the body still, which `isHeld` tells; open,
 * it holds the body itself, by `hold`.
 */
export function useInventory(
  hold: (still: boolean) => void,
  isHeld: () => boolean,
) {
  const { purse } = useTold();
  const [opened, setOpened] = useState(false);
  /** What a script has the player hold, whatever the world says. */
  const [scripted, setScripted] = useState<WithHeld | null>(null);

  const open = useCallback(() => {
    hold(true);
    setOpened(true);
    // The pointer goes free, so the mouse can reach the way out.
    if (document.pointerLockElement !== null) document.exitPointerLock();
  }, [hold]);

  const close = useCallback(() => {
    hold(false);
    setOpened(false);
  }, [hold]);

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

  /** Opens it with `held` in it, for a script. */
  const openWith = useCallback(
    (held: Held | null) => {
      setScripted({ held });
      open();
    },
    [open],
  );

  const { held } = scripted ?? { held: purse };
  return { opened, held, open, openWith, carry: setScripted, close };
}
