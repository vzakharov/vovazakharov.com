import type { PropsWithChildren } from 'react';

import type { Rect } from '@/board/shared/lib/camera';

import classes from './board-viewer.module.scss';

/**
 * What the board is drawn on: a box of its own fixed size, `extent`, that
 * nothing in it reaches out of. Without one, Chromium sorts every card into
 * layers again on each frame of a pan.
 */
export function Backing({
  extent: { x, y, width, height },
  children,
}: PropsWithChildren<Readonly<{ extent: Rect }>>) {
  return (
    <div
      className={classes['backing']}
      style={{ left: x, top: y, width, height }}
    >
      <div className={classes['origin']} style={{ left: -x, top: -y }}>
        {children}
      </div>
    </div>
  );
}
