import type { Ref } from 'react';

import type { Rect } from '@/board/shared/lib/camera';
import type { PlacedItem } from '@/board/entities/item';
import {
  type PictureSizes,
  rungFor,
  servedPicture,
  sizeOf,
} from '@/board/features/pictures';

import { grown, overlaps, type View } from '../lib/view.ts';
import classes from './board-viewer.module.scss';
import { Card } from './card.tsx';

/** How far the tape, the tags and the tilt stick out of an item's rect. */
const OVERHANG = 60;

/** The cards standing in `view`, each picture at the size the view needs. */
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
  rects: ReadonlyMap<string, Rect>;
  view: View;
  address: string;
  pictures: PictureSizes;
  found: ReadonlySet<string>;
  /** The match the search stands on. */
  current: string | undefined;
  ref: Ref<HTMLDivElement>;
}>) {
  const area = grown(view.area, OVERHANG);
  const drawn = items.filter((item) => {
    const rect = rects.get(item.id);
    return rect !== undefined && overlaps(area, rect);
  });
  return (
    <div ref={ref} className={classes['world']}>
      {drawn.map((item) => {
        const size =
          item.kind === 'image' ? sizeOf(pictures, item.src) : undefined;
        return (
          <Card
            key={item.id}
            {...{ item, address }}
            proportions={size}
            src={
              item.kind === 'image' && size !== undefined
                ? `${address}/${servedPicture(item.src, rungFor(size, item.w * view.picturePixels))}`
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
