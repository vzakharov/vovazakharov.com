import type { WithChildren } from '@/kernel/shared/typings';

import classes from './press.module.scss';

/** What hears that it is pressed. */
export type Pressed = {
  onPress: (() => void) | undefined;
  /** A mouse is over it, or the keyboard on it. */
  onLook?: () => void;
};

/** A button that does something to the whole board. */
export function Press({ onPress, onLook, children }: Pressed & WithChildren) {
  return (
    <button
      type="button"
      className={classes['press']}
      onClick={onPress}
      onPointerEnter={onLook}
      onFocus={onLook}
    >
      {children}
    </button>
  );
}
