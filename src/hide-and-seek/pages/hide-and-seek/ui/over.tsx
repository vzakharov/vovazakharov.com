import type { Lasting } from '@/hide-and-seek/widgets/round';

import type COPY from '../config/messages/en.json';
import { clock, filled } from '../lib/worded';
import classes from './hide-and-seek.module.scss';
import type { Played } from './use-game';

export type WithPlayed = { played: Played };

type OverProps = WithPlayed &
  Lasting & {
    copy: (typeof COPY)['over'];
  };

/** Tells that the player was caught, and what they can do about it. */
export function Over({ played, lastedFor, copy }: OverProps) {
  const { again, take, watch } = played;
  const onWatch = (): void => {
    const last = take();
    if (last !== null) watch(last);
  };
  return (
    <div className={classes['over']} role="alert">
      <p>{filled(copy.caught, { time: clock(lastedFor) })}</p>
      <div className={classes['choices']}>
        <button type="button" className={classes['button']} onClick={again}>
          {copy.again}
        </button>
        <button type="button" className={classes['button']} onClick={onWatch}>
          {copy.watch}
        </button>
      </div>
    </div>
  );
}
