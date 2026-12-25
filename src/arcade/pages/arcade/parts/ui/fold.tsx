import type { PropsWithChildren } from 'react';

import classes from './fold.module.scss';

type FoldProps = PropsWithChildren<{ says: string }>;

/** What is folded away until somebody asks. */
export const Fold = ({ says, children }: FoldProps) => (
  <details className={classes['fold']}>
    <summary>{says}</summary>
    {children}
  </details>
);
