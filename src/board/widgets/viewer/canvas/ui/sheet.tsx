import type { PropsWithChildren } from 'react';

import type { Rect } from '@/board/shared/lib/camera';

import classes from './board-viewer.module.scss';

const NOTHING: Rect = { x: 0, y: 0, width: 0, height: 0 };

/**
 * What the board is drawn on: a box of its own fixed size, `extent`, that
 * nothing in it reaches out of, and no size until the cards are measured. Without one, Chromium sorts every card into
 * layers again on each frame of a pan.
 */
export function Sheet({
  extent: { x, y, width, height } = NOTHING,
  children,
}: PropsWithChildren<Readonly<{ extent: Rect | undefined }>>) {
  return (
    <div
      className={classes['sheet']}
      style={{ left: x, top: y, width, height }}
    >
      <div className={classes['origin']} style={{ left: -x, top: -y }}>
        {children}
      </div>
    </div>
  );
}
