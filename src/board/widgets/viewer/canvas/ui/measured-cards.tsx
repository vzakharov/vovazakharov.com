import { useEffect, useRef } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Rect } from '@/board/shared/lib/camera';
import type { PlacedItem } from '@/board/entities/item';
import { type PictureSizes, sizeOf } from '@/board/features/pictures';

import classes from './board-viewer.module.scss';
import { Card } from './card.tsx';

/**
 * Every card laid out once, unseen and with an empty box for each picture, and
 * the rect each takes handed to `onRects`: a card's height is its text's, and
 * only the browser knows it. Waits for the fonts, whose metrics decide it.
 */
export function MeasuredCards({
  items,
  address,
  pictures,
  onRects,
}: Readonly<{
  items: readonly PlacedItem[];
  address: string;
  pictures: PictureSizes;
  onRects: (rects: ReadonlyMap<string, Rect>) => void;
}>) {
  const worldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isStale = false;
    const measure = async (): Promise<void> => {
      // Reading a size lays the cards out, which is what asks for their fonts.
      worldRef.current?.getBoundingClientRect();
      await document.fonts.ready;
      const nodes =
        worldRef.current?.querySelectorAll<HTMLElement>('[data-id]');
      if (isStale || nodes === undefined) return;
      onRects(
        new Map(
          [...nodes].map((node) => [
            node.dataset['id'] ?? '',
            {
              x: node.offsetLeft,
              y: node.offsetTop,
              width: node.offsetWidth,
              height: node.offsetHeight,
            },
          ]),
        ),
      );
    };
    measure().catch(reportError);
    return () => {
      isStale = true;
    };
  }, [onRects]);

  return (
    <div ref={worldRef} className={cx(classes['world'], classes['unseen'])}>
      {items.map((item) => (
        <Card
          key={item.id}
          {...{ item, address }}
          proportions={
            item.kind === 'image' ? sizeOf(pictures, item.src) : undefined
          }
        />
      ))}
    </div>
  );
}
