import { cx } from '@/kernel/shared/lib/class-names';

import type COPY from '../config/messages/en.json';
import { calledBy, filled } from '../lib/worded';
import type { Told } from './game';
import classes from './hide-and-seek.module.scss';
import marks from './legend.module.scss';

type SightProps = { told: Told; copy: (typeof COPY)['sight'] };

/** Who is about, each count by the colour it is drawn in on the map, and which room the player is in. */
export function Sight({ told, copy }: SightProps) {
  const { inSight, hunting, hiding, elsewhere, room } = told;
  const dot = (mark: 'comes' | 'hides') => (
    <i className={cx(classes['dot'], marks[mark])} aria-hidden />
  );
  return (
    <div className={classes['sight']}>
      <p>
        <b>{inSight}</b> {copy.inSight}
      </p>
      <p className={classes['counts']}>
        <span>
          {dot('comes')}
          {filled(copy.hunting, { count: hunting })}
        </span>
        {hiding > 0 && (
          <span>
            {dot('hides')}
            {filled(copy.hiding, { count: hiding })}
          </span>
        )}
        {elsewhere > 0 && (
          <span>{filled(copy.elsewhere, { count: elsewhere })}</span>
        )}
      </p>
      <p>{filled(copy.room, calledBy(room))}</p>
    </div>
  );
}
