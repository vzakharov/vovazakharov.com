import { type RefObject, useCallback, useEffect, useRef } from 'react';

import { heldNow } from '@/cube/features/account';

/** What Escape closes by itself: a dialog, which holds focus while it is open. */
const WINDOWS = 'dialog, [role="dialog"]';

/**
 * Calls `then` at each press of Escape but one that closes a dialog; the
 * answer stops that. A dialog hears the key first and may be closed by now, so
 * it is told by where the key was pressed, not by whether one is open.
 */
export function onEscape(then: () => void): () => void {
  const pressed = ({ key, repeat, target }: KeyboardEvent): void => {
    if (key !== 'Escape' || repeat) return;
    if (target instanceof Element && target.closest(WINDOWS) !== null) return;
    then();
  };
  globalThis.addEventListener('keydown', pressed);
  return () => {
    globalThis.removeEventListener('keydown', pressed);
  };
}

export type WithOnMenu = {
  /**
   * Asks for the menu: Escape pressed with the pointer free and no dialog
   * open, or, on a touch screen, which has no Escape, its menu button.
   */
  onMenu: () => void;
};

export type WithPaused = {
  /** Whether the menu is over the walk, which holds the body still. */
  paused: boolean;
};

export type WithMenu = WithOnMenu & WithPaused;

/**
 * What holds the body still: the menu, the veil, a step of the account's under
 * way, or a dialog, which says so by `hold`. `isHeld` is read by every frame.
 * Escape asks for the menu while nothing does.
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
