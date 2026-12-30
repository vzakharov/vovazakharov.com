import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { Clickable } from '@/kernel/shared/typings';

import classes from './paper-button.module.scss';

type PaperButtonProps = Clickable & {
  children: ReactNode;
  /** Whether it is what the paper is out for, and not one of the ways round it. */
  isMain?: boolean;
  disabled?: boolean;
};

/** A button beside a piece of paper held in the hands. */
export function PaperButton({ isMain = false, ...button }: PaperButtonProps) {
  return (
    <button
      type="button"
      className={cx(classes[isMain ? 'main' : 'quiet'])}
      {...button}
    />
  );
}
