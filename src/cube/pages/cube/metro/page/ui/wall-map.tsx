import { useCallback } from 'react';

import type { Labeled, Sized } from '@/kernel/shared/typings';

import { LATIN } from '@/cube/shared/lettering';
import { PaintedCanvas } from '@/cube/shared/ui';
import type { Stop } from '@/cube/entities/world';

import { drawStationMap } from '../../../stations';
import classes from './metro-page.module.scss';

type WallMapProps = Labeled & { station: Stop | null };

/**
 * The map that hangs on the walls of `station`, in letters whoever has not been
 * down there can read, and nothing on its paper until there is one.
 */
export function WallMap({ label, station }: WallMapProps) {
  const paint = useCallback(
    (context: CanvasRenderingContext2D, { width, height }: Sized) => {
      context.clearRect(0, 0, width, height);
      if (station === null) return;
      context.imageSmoothingQuality = 'high';
      context.drawImage(drawStationMap(LATIN, station), 0, 0, width, height);
    },
    [station],
  );
  return <PaintedCanvas {...{ paint, label }} className={classes['map']} />;
}
