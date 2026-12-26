import type { Named } from '@/kernel/shared/typings';

import classes from './chip.module.scss';
import type { Pressed } from './press';

type ChipProps = Named &
  Pressed & {
    /** Whether it sits in its socket. */
    isIn: boolean;
  };

/** A word, as the part of the board it is. */
export function Chip({ name, isIn, onPress, onLook }: ChipProps) {
  return (
    <button
      type="button"
      className={classes['chip']}
      aria-pressed={isIn}
      onClick={onPress}
      onPointerEnter={onLook}
      onFocus={onLook}
    >
      <span>{name}</span>
    </button>
  );
}
