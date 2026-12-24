import type { ComponentProps } from 'react';

import { cx } from '@/kernel/shared/lib/class-names';

import classes from './map-canvas.module.scss';

type MapCanvasProps = ComponentProps<'canvas'> & {
  /** Whether it lies over a picture rather than the walk. */
  isInset?: boolean;
};

/** A canvas filling its box that a map is drawn on, holding the map's colours. */
export const MapCanvas = ({ isInset = false, ...rest }: MapCanvasProps) => (
  <canvas
    className={cx(classes['canvas'], isInset && classes['inset'])}
    {...rest}
  />
);
