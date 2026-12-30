import { cx } from '@/kernel/shared/lib/class-names';

<<<<<<< HEAD
=======
import { sheetKey } from '@/cube/entities/world';
import { drawInk, drawSheet } from '@/cube/features/paper';

>>>>>>> origin/claude/creatures-roam-xqpryp
import type { Pile } from '../lib/piles';
import { SheetPicture } from './sheet-picture';
import classes from './sheet-pile.module.scss';

/** A pile of the player's sheets, small: what is on the top one, and how many there are where that is more than one. */
export function SheetPile({ top, drawing, sheets }: Pile) {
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
