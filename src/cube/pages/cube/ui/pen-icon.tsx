import type { ReactNode } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';
import type { WithOptionalClassName } from '@/kernel/shared/typings';

import type { Inked, PenKind } from '@/cube/shared/backend-protocol';
import { cssRgb, hex } from '@/cube/shared/lib/colour';

import classes from './pen-icon.module.scss';

type InUse = { isInUse: boolean };

function Ballpoint({ isInUse }: InUse) {
  return (
    <>
      <rect x="9" y="1" width="6" height="7" rx="2" />
      <rect className={classes['pale']} x="8" y="5" width="8" height="42" />
      <rect x="11.2" y="8" width="1.6" height="38" />
      {isInUse ? (
        <>
          <path className={classes['steel']} d="M10.8 54h2.4L12 62z" />
          <path d="M8 46h8l-2.4 10h-3.2z" />
        </>
      ) : (
        <>
          <path d="M16.6 40.5h2.6v15h-1.4v-12h-1.2z" />
          <rect x="7" y="40" width="10" height="23" rx="2.5" />
        </>
      )}
    </>
  );
}

function Marker({ isInUse }: InUse) {
  return (
    <>
      <rect x="6.5" y="1" width="11" height="8" rx="2.5" />
      <rect className={classes['dark']} x="6" y="6" width="12" height="36" />
      <rect x="6" y="15" width="12" height="17" />
      {isInUse ? (
        <>
          <path d="M9.4 50h5.2v9.4l-5.2 3z" />
          <path className={classes['dark']} d="M6 42h12l-2 9H8z" />
        </>
      ) : (
        <rect x="5" y="39" width="14" height="24" rx="2.5" />
      )}
    </>
  );
}

/** A pen with no cap to take off: one in use has drawn a line, and is off the end of it. */
function Capless({ isInUse, children }: InUse & { children: ReactNode }) {
  return (
    <>
      {isInUse && (
        <path d="M3.5 61.6q3.6-4.4 7.4-1.7t9-1.4l.6 1.5q-5.4 4.3-9.6 1.6t-6.4 1.5z" />
      )}
      <g transform={`translate(0 ${isInUse ? -5 : 0})`}>{children}</g>
    </>
  );
}

function Pencil({ isInUse }: InUse) {
  return (
    <Capless {...{ isInUse }}>
      <rect
        className={classes['eraser']}
        x="9"
        y="6"
        width="6"
        height="6"
        rx="1.5"
      />
      <rect className={classes['brass']} x="8.5" y="10" width="7" height="5" />
      <path d="M8.5 15h7v33h-7zM10.8 15v33M13.2 15v33" />
      <path className={classes['wood']} d="M8.5 48h7l-2.3 10h-2.4z" />
      <path d="M10.8 58h2.4L12 62.6z" />
    </Capless>
  );
}

function Crayon({ isInUse }: InUse) {
  return (
    <Capless {...{ isInUse }}>
      <rect x="6.5" y="19" width="11" height="8" rx="1.5" />
      <path d="M7.4 49h9.2l-2.3 12.4q-2.3 1.2-4.6 0z" />
      <rect x="6" y="22" width="12" height="28" />
      <path
        className={classes['paper']}
        d="M6 22h12v3H6zM6 27.6h12v16.8H6zM6 47h12v3H6z"
      />
    </Capless>
  );
}

function Lipstick({ isInUse }: InUse) {
  return (
    <>
      {isInUse ? (
        <>
          <path d="M8 44h8v11q0 3-2 4.2l-4 2.6q-2 1-2-2z" />
          <rect
            className={classes['steel']}
            x="6.5"
            y="36"
            width="11"
            height="10"
          />
        </>
      ) : (
        <rect x="4.5" y="38" width="15" height="25" rx="2.5" />
      )}
      <rect
        className={classes['brass']}
        x="5"
        y="18"
        width="14"
        height="18"
        rx="2"
      />
      <rect
        className={classes['dark']}
        x="4.8"
        y="34.5"
        width="14.4"
        height="4"
      />
    </>
  );
}

const LOOKS: Record<PenKind, (props: InUse) => ReactNode> = {
  ballpoint: Ballpoint,
  marker: Marker,
  pencil: Pencil,
  crayon: Crayon,
  lipstick: Lipstick,
};

type PenIconProps = Inked & WithOptionalClassName & Partial<InUse>;

/** A pen of its kind and in its ink, point down: put away with its cap on, or, where it `isInUse`, drawing. */
export function PenIcon({
  kind,
  ink,
  className,
  isInUse = false,
}: PenIconProps) {
  const Look = LOOKS[kind];
  return (
    <svg
      className={cx(classes['pen'], className)}
      viewBox="0 0 24 64"
      fill={cssRgb(hex(ink))}
      aria-hidden
    >
      <Look {...{ isInUse }} />
    </svg>
  );
}
