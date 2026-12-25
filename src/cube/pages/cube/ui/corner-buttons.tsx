import classes from './cube.module.scss';

/** What a corner's button says, and does. */
type Labelled = { label: string; onPress: () => void };

type CornerButtonsProps = { buttons: readonly Labelled[] };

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
