import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { heldNow } from '@/cube/features/account';

import { onEscape } from './escape';

/** A walk the menu can come over. */
export type WithMenu = {
  /** Whether the menu is over the walk, which holds the body still. */
  paused: boolean;
  /**
   * Asks for the menu: Escape pressed with the pointer free and no dialog
   * open, or, on a touch screen, which has no Escape, its menu button.
   */
  onMenu: () => void;
};

/**
 * What holds the body still: a dialog, which says so by `hold`, the menu, a
 * dark over the page or a sign-in under way. `isHeld` is for every frame to
 * ask. While nothing does, Escape asks for the menu.
 */
export function useStill(
  { paused, onMenu }: WithMenu,
  isVeiledRef: RefObject<boolean>,
) {
  /** Whether a dialog is open. */
  const offeringRef = useRef(false);
  const pausedRef = useRef(paused);
  const onMenuRef = useRef(onMenu);
  useEffect(() => {
    pausedRef.current = paused;
    onMenuRef.current = onMenu;
  });

  const hold = useCallback((still: boolean) => {
    offeringRef.current = still;
  }, []);
  const isHeld = useCallback(
    () =>
      offeringRef.current ||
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
