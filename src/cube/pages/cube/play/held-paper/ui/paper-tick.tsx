import { useId } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import classes from './paper-tick.module.scss';

type PaperTickProps = Labeled & {
  isTicked: boolean;
  onTick: (isTicked: boolean) => void;
};

/** A box to tick beside a piece of paper, or over it. */
export function PaperTick({ label, isTicked, onTick }: PaperTickProps) {
  const id = useId();
  return (
    <label className={classes['tick']} htmlFor={id}>
      <input
        {...{ id }}
        aria-label={label}
        type="checkbox"
        checked={isTicked}
        onChange={({ target }) => {
          onTick(target.checked);
        }}
      />
      <span>{label}</span>
    </label>
  );
}
