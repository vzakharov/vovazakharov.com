import { cx } from '@/kernel/shared/lib/class-names';

import type COPY from '../config/messages/en.json';
import classes from './cube.module.scss';
import { isLoading, isOff, type Veiling } from './use-veil';

type VeilProps = Veiling & { copy: (typeof COPY)['veil'] };

/** The dark over the page before a walk is drawn, and while a player is dead. */
export function Veil({ veiled, copy }: VeilProps) {
  if (veiled === null || veiled === 'seen') return null;
  return (
    <div className={cx(classes['veil'], isOff(veiled) && classes[veiled])}>
      {isLoading(veiled) && (
        <output className={classes['loading']}>{copy.loading}</output>
      )}
    </div>
  );
}
