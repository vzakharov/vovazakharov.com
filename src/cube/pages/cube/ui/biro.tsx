import { cx } from '@/kernel/shared/lib/class-names';
import type { WithOptionalClassName } from '@/kernel/shared/typings';

import type { Inked } from '@/cube/shared/backend-protocol';
import { cssRgb, hex } from '@/cube/shared/lib/colour';

import classes from './biro.module.scss';

type BiroProps = Inked & WithOptionalClassName & { isUncapped?: boolean };

/** A pen of `ink`, point down, its cap on unless it `isUncapped`. */
export function Biro({ ink, className, isUncapped = false }: BiroProps) {
  return (
    <svg
      className={cx(classes['biro'], className)}
      viewBox="0 0 24 64"
      fill={cssRgb(hex(ink))}
      aria-hidden
    >
      <rect x="9" y="1" width="6" height="7" rx="2" />
      <rect className={classes['barrel']} x="8" y="5" width="8" height="42" />
      <rect x="11.2" y="8" width="1.6" height="38" />
      {isUncapped ? (
        <>
          <path className={classes['tip']} d="M10.8 54h2.4L12 62z" />
          <path d="M8 46h8l-2.4 10h-3.2z" />
        </>
      ) : (
        <>
          <path d="M16.6 40.5h2.6v15h-1.4v-12h-1.2z" />
          <rect x="7" y="40" width="10" height="23" rx="2.5" />
        </>
      )}
    </svg>
  );
}
