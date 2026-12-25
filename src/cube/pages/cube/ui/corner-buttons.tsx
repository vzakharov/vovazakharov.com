<<<<<<< HEAD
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
=======
import classes from './cube.module.scss';
import type { WithOnMenu } from './use-hold';

type CornerButtonsProps = WithOnMenu & {
  onInventory: () => void;
  copy: { menu: string; inventory: string };
};

/** The ways to the menu and the inventory on a touch screen, which has no keys for them. */
export function CornerButtons({
  copy,
  onMenu,
  onInventory,
}: CornerButtonsProps) {
  const ways = [
    { label: copy.menu, open: onMenu },
    { label: copy.inventory, open: onInventory },
  ];
  return (
    <div className={classes['corner']}>
      {ways.map(({ label, open }) => (
>>>>>>> origin/main
        <button
          key={label}
          type="button"
          className={classes['menu']}
<<<<<<< HEAD
          onClick={onPress}
=======
          onClick={open}
>>>>>>> origin/main
        >
          {label}
        </button>
      ))}
    </div>
  );
}
