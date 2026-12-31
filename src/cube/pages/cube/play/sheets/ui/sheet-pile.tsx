import { cx } from '@/kernel/shared/lib/class-names';
<<<<<<< HEAD
import type { Sized } from '@/kernel/shared/typings';

import { PaintedCanvas } from '@/cube/shared/ui';
import { sheetKey } from '@/cube/entities/world';
import { drawInkedSheet } from '@/cube/features/paper';

import type { Pile } from '../lib/piles';
=======

import type { Pile } from '../lib/piles';
import { SheetPicture } from './sheet-picture';
>>>>>>> origin/main
import classes from './sheet-pile.module.scss';

/** A pile of the player's sheets, small: what is on the top one, and how many there are where that is more than one. */
export function SheetPile({ top, drawing, sheets }: Pile) {
<<<<<<< HEAD
  const name = sheetKey(top);
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawInkedSheet(context, sized, name, drawing);
    },
    [name, drawing],
  );
=======
>>>>>>> origin/main
  return (
    <span
      className={cx(
        classes['pile'],
        sheets > 1 && classes['several'],
        top.cubon !== undefined && classes['gift'],
      )}
    >
      <SheetPicture
        sheet={top}
        {...{ drawing }}
        className={cx(classes['sheet'])}
      />
      {sheets > 1 && <span className={classes['count']}>×{sheets}</span>}
    </span>
  );
}
