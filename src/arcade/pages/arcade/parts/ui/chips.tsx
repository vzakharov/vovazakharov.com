import type { PropsWithChildren } from 'react';

import classes from './chips.module.scss';

/** Chips in rows, as many to a row as there is room for. */
export const Chips = ({ children }: PropsWithChildren) => (
  <div className={classes['chips']}>{children}</div>
);
