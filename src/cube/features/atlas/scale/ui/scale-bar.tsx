import type { Labeled } from '@/kernel/shared/typings';

import { scaleOf } from '../model/scale';
import classes from './scale-bar.module.scss';

/** The scale of a map a pixel of which is walked in `secondsAPixel`. */
export function ScaleBar({
  secondsAPixel,
  label,
}: Labeled & { secondsAPixel: number }) {
  const { width, walk } = scaleOf(secondsAPixel);
  return (
    <p className={classes['scale']} title={label}>
      <span className={classes['length']} style={{ width }} />
      {walk}
    </p>
  );
}
