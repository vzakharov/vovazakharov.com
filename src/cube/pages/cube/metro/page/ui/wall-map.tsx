import { useCallback } from 'react';

import type { Labeled, Sized } from '@/kernel/shared/typings';

import { LATIN } from '@/cube/shared/lettering';
import { PaintedCanvas } from '@/cube/shared/ui';
import { nearestPlatform } from '@/cube/entities/world';

import { drawStationMap } from '../../../stations';
import type { Shown } from '../../station';
import classes from './metro-page.module.scss';

type WallMapProps = Labeled & { shown: Shown | null };

/**
 * The map that hangs by the platform `shown`, in letters whoever has not been
 * down there can read, and nothing on its paper until there is one.
 */
export function WallMap({ label, shown }: WallMapProps) {
  const paint = useCallback(
    (context: CanvasRenderingContext2D, { width, height }: Sized) => {
      context.clearRect(0, 0, width, height);
      if (shown === null) return;
      const { station, take } = shown;
      const platform = nearestPlatform(station, take.pose);
      if (platform === null) throw new Error('A station with no platform');
      context.imageSmoothingQuality = 'high';
      const map = drawStationMap(LATIN, station, platform.chart);
      context.drawImage(map, 0, 0, width, height);
    },
    [shown],
  );
  return <PaintedCanvas {...{ paint, label }} className={classes['map']} />;
}
