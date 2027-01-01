import type { Ref } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import type { Rect } from '@/board/shared/lib/camera';
import type { PlacedItem } from '@/board/entities/item';
import {
  type PictureSizes,
  rungFor,
  servedPicture,
  sizeOf,
} from '@/board/features/pictures';

import { overlaps, type View } from '../lib/view.ts';
import classes from './board-viewer.module.scss';
import { Card } from './card.tsx';

/**
 * Every card of the board, wherever the camera is: putting cards in and taking
 * them out as it moves stutters. Pictures in `view` are as sharp as it asks and
 * the rest the smallest there are, which keeps a phone's memory; before there
 * is a view, their boxes stand empty.
 */
export function DrawnCards({
  items,
  rects,
  view,
  address,
  pictures,
  found,
  current,
  ref,
}: Readonly<{
  items: readonly PlacedItem[];
  rects: ReadonlyMap<string, Rect> | undefined;
  view: View | undefined;
  address: string;
  pictures: PictureSizes;
  found: ReadonlySet<string>;
  /** The match the search stands on. */
  current: string | undefined;
  ref: Ref<HTMLDivElement>;
}>) {
  /** Picture pixels wanted per unit of the board, at the item. */
  const sharpnessOf = ({ id }: PlacedItem): number => {
    const rect = rects?.get(id);
    return view !== undefined && rect !== undefined && overlaps(view.area, rect)
      ? view.picturePixels
      : 0;
  };
  return (
    <div
      ref={ref}
      className={cx(classes['world'], rects === undefined && classes['unseen'])}
    >
      {items.map((item) => {
        const size =
          item.kind === 'image' ? sizeOf(pictures, item.src) : undefined;
        return (
          <Card
            key={item.id}
            {...{ item, address }}
            proportions={size}
            src={
              item.kind === 'image' && size !== undefined && view !== undefined
                ? `${address}/${servedPicture(item.src, rungFor(size, item.w * sharpnessOf(item)))}`
                : undefined
            }
            isFound={found.has(item.id)}
            isCurrent={item.id === current}
          />
        );
      })}
    </div>
  );
}
