import { useId } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import classes from './settings.module.scss';

type CheckProps = Labeled & {
  isOn: boolean;
  isDisabled?: boolean;
  onSwitch: (isOn: boolean) => void;
};

/** A box to tick, with what it does beside it. */
export function Check({
  isOn,
  isDisabled = false,
  onSwitch,
  label,
}: CheckProps) {
  const id = useId();
  return (
    <label htmlFor={id} className={classes['check']}>
      <input
        {...{ id }}
        aria-label={label}
        type="checkbox"
        checked={isOn}
        disabled={isDisabled}
        onChange={({ target }) => {
          onSwitch(target.checked);
        }}
      />
      <span>{label}</span>
    </label>
  );
}
