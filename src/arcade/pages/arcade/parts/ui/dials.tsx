import type { PropsWithChildren } from 'react';

import classes from './dials.module.scss';

/** What is turned rather than pressed, side by side. */
export const Dials = ({ children }: PropsWithChildren) => (
  <div className={classes['dials']}>{children}</div>
);
