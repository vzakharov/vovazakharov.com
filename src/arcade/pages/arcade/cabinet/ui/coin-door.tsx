import type { Trim } from '../lib/trim';
import classes from './coin-door.module.scss';

type CoinDoorProps = Pick<Trim, 'slots'> & { onOpen: () => void };

const SLOTS = ['left', 'right'] as const;

/** The door in a machine's belly, which is where it opens. */
export function CoinDoor({ slots, onOpen }: CoinDoorProps) {
  return (
    <button type="button" className={classes['door']} onClick={onOpen}>
      <span className={classes['slots']} aria-hidden>
        {SLOTS.slice(0, slots).map((slot) => (
          <i key={slot} className={classes['slot']} />
        ))}
      </span>
      <span className={classes['lock']}>Open it up</span>
    </button>
  );
}
