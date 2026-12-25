import classes from './chip.module.scss';

type ChipProps = {
  name: string;
  /** Whether it sits in its socket. */
  isIn: boolean;
  onPress: () => void;
  /** Somebody looks at it. */
  onLook?: () => void;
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
