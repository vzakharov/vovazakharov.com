import { type RefObject, useCallback } from 'react';

import { useKeyPress } from '@/cube/shared/lib/key-press';

import type { Walk } from './walk-contract';

/** The key that is done with a match in the hands, by position as the walk's are. */
export const AWAY_KEY = { code: 'KeyX', key: 'X' };

/**
 * Has the hands of the walk in `sceneRef` done with the match in them, at its
 * key or at a call of what this returns, unless something else holds the body
 * still, which `isHeld` tells.
 */
export function usePutAway(
  sceneRef: RefObject<Walk | null>,
  isHeld: () => boolean,
): () => void {
  const putAway = useCallback(() => {
    if (!isHeld()) sceneRef.current?.order('away');
  }, [sceneRef, isHeld]);
  useKeyPress(AWAY_KEY.code, putAway);
  return putAway;
}
