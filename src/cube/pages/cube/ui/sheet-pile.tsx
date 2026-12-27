import { useCallback } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { Sized } from '@/kernel/shared/typings';

import { sheetKey } from '@/cube/entities/world';

import { drawInk } from '../lib/ink';
import type { Pile } from '../lib/piles';
import { drawSheet } from '../lib/sheet-paper';
import { PaintedCanvas } from './painted-canvas';
import classes from './sheet-pile.module.scss';

/** A pile of the player's sheets, small: what is on the top one, and how many there are where that is more than one. */
export function SheetPile({ top, drawing, sheets }: Pile) {
  const name = sheetKey(top);
  const paint = useCallback(
    (context: CanvasRenderingContext2D, sized: Sized): void => {
      drawSheet(context, sized, name);
      drawInk(context, drawing, sized);
    },
    [name, drawing],
  );
  return (
    <span className={cx(classes['pile'], sheets > 1 && classes['several'])}>
      <PaintedCanvas {...{ paint }} className={cx(classes['sheet'])} />
      {sheets > 1 && <span className={classes['count']}>×{sheets}</span>}
    </span>
  );
}
