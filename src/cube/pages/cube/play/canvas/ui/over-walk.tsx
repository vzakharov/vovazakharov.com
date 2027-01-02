import { cx } from '@/kernel/shared/lib/class-names';
import type { WithChildren } from '@/kernel/shared/typings';

import classes from './over-walk.module.scss';

type OverWalkProps = WithChildren & {
  /** Whether the page is worked by fingers. */
  isFingered: boolean;
  /** Whether paper is in the hands, which is seen over the walk too. */
  isPaperOut: boolean;
};

/** What is told and pressed over the walk, giving way to paper in the hands. */
export const OverWalk = ({
  isFingered,
  isPaperOut,
  children,
}: OverWalkProps) => (
  <div
    className={cx(
      classes['over'],
      isFingered && classes['fingered'],
      isPaperOut && classes['hush'],
    )}
  >
    {children}
  </div>
);
