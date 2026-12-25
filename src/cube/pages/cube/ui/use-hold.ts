import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { heldNow } from '@/cube/features/account';

import { onEscape } from './escape';

export type WithOnMenu = {
  /**
   * Asks for the menu: Escape pressed with the pointer free and no dialog
   * open, or, on a touch screen, which has no Escape, its menu button.
   */
  onMenu: () => void;
};

export type WithMenu = WithOnMenu & {
  /** Whether the menu is over the walk, which holds the body still. */
  paused: boolean;
};

/**
 * What holds the body still: the menu, the veil, a step of the account's under
 * way, or a dialog, which says so by `hold`. `isHeld` is read by every frame. Escape asks for the menu while
 * nothing does.
 */
export function useHold(
  { paused, onMenu }: WithMenu,
  isVeiledRef: RefObject<boolean>,
) {
  const isOpenRef = useRef(false);
  const pausedRef = useRef(paused);
  const onMenuRef = useRef(onMenu);
  useEffect(() => {
    pausedRef.current = paused;
    onMenuRef.current = onMenu;
  });
  const hold = useCallback((still: boolean) => {
    isOpenRef.current = still;
  }, []);
  const isHeld = useCallback(
    () =>
      isOpenRef.current ||
      pausedRef.current ||
      isVeiledRef.current ||
      heldNow().step.at !== 'idle',
    [isVeiledRef],
  );
  // While the pointer is held, the browser takes Escape to free it, so the
  // menu takes a second one.
  useEffect(
    () =>
      onEscape(() => {
        if (document.pointerLockElement !== null) return;
        if (isHeld()) return;
        onMenuRef.current();
      }),
    [isHeld],
  );
  return { hold, isHeld };
}
