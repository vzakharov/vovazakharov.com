import type { Labeled } from '@/kernel/shared/typings';

import classes from './cube.module.scss';

/** What a corner's button says, and does. */
type Pressable = Labeled & { onPress: () => void };

type CornerButtonsProps = { buttons: readonly Pressable[] };

/** A touch screen's ways to the menu and to what the player carries, under the floor's number. */
export function CornerButtons({ buttons }: CornerButtonsProps) {
  return (
    <div className={classes['corner']}>
      {buttons.map(({ label, onPress }) => (
        <button
          key={label}
          type="button"
          className={classes['menu']}
          onClick={onPress}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
