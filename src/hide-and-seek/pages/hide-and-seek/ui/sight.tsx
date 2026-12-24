import type COPY from '../config/messages/en.json';
import { calledBy, filled } from '../lib/worded';
import type { Told } from './game';
import classes from './hide-and-seek.module.scss';

type SightProps = { told: Told; copy: (typeof COPY)['sight'] };

/** Who is about, and which room the player is in. */
export function Sight({ told, copy }: SightProps) {
  const { inSight, coming, waiting, elsewhere, room } = told;
  const others = [
    filled(copy.coming, { count: coming }),
    ...(waiting === 0 ? [] : [filled(copy.waiting, { count: waiting })]),
    ...(elsewhere === 0 ? [] : [filled(copy.elsewhere, { count: elsewhere })]),
  ];
  return (
    <div className={classes['sight']}>
      <p className={classes['inSight']}>
        {filled(copy.inSight, { count: inSight })}
      </p>
      <p>{others.join(', ')}</p>
      <p>{filled(copy.room, calledBy(room))}</p>
    </div>
  );
}
