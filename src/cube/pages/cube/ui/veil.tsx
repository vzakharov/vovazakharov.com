import { cx } from '@/kernel/shared/lib/class-names';

import classes from './cube.module.scss';
import type { Veiling } from './use-dying';

/** The dark over the page while a player is dead, coming off as they rise. */
export function Veil({ dying }: Veiling) {
  if (dying === null || dying === 'seen') return null;
  return (
    <div
      className={cx(classes['veil'], dying === 'lifting' && classes['lifting'])}
    />
  );
}
