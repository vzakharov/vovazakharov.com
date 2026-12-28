import { type RefObject, useCallback, useEffect, useRef } from 'react';

import type { Altered } from '@/cube/entities/ledger';
import type { Lots } from '@/cube/entities/world';

import type { Refreshing } from './cube-scene-contract';

/**
 * Whose every room is, as `scene` reads it frame by frame; a login, a logout or
 * anything anybody changed redraws the rooms.
 */
export function useLots(
  altered: Altered,
  viewer: string | null,
  scene: RefObject<Refreshing | null>,
): () => Lots {
  const { sold } = altered;
  const lotsRef = useRef<Lots>({ sold, viewer });
  useEffect(() => {
    lotsRef.current = { sold, viewer };
    scene.current?.refresh();
  }, [altered, sold, viewer, scene]);
  return useCallback(() => lotsRef.current, []);
}
