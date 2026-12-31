import type { WithOnMenu } from '../../windows';
import classes from './cube.module.scss';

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
        <button
          key={label}
          type="button"
          className={classes['menu']}
          onClick={open}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
