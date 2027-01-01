import { type RefObject, useEffect, useState } from 'react';

import type { Rect } from '@/board/shared/lib/camera';
import { layoutRect } from '@/board/shared/lib/layout-rect';

/**
 * The rect each card in `worldRef` takes, by its item's id, once known: a card's
 * height is its text's, and only the browser knows it. Waits for the fonts,
 * whose metrics decide it.
 */
export function useRects(
  worldRef: RefObject<HTMLElement | null>,
): ReadonlyMap<string, Rect> | undefined {
  const [rects, setRects] = useState<ReadonlyMap<string, Rect>>();

  useEffect(() => {
    let isStale = false;
    const measure = async (): Promise<void> => {
      // Reading a size lays the cards out, which is what asks for their fonts.
      worldRef.current?.getBoundingClientRect();
      await document.fonts.ready;
      const nodes =
        worldRef.current?.querySelectorAll<HTMLElement>('[data-id]');
      if (isStale || nodes === undefined) return;
      setRects(
        new Map(
          [...nodes].map((node) => [
            node.dataset['id'] ?? '',
            layoutRect(node),
          ]),
        ),
      );
    };
    measure().catch(reportError);
    return () => {
      isStale = true;
    };
  }, [worldRef]);

  return rects;
}
