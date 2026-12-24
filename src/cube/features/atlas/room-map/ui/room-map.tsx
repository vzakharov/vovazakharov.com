'use client';

import { useEffect, useRef } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import type { InRoomOf, WithLots } from '@/cube/entities/world';

import { MapCanvas } from '../../canvas';
import { centredOn, plantedAtlas } from '../../chart';
import { drawingOf } from '../../drawing';

/** The pixels a room's side takes, on every floor: a third of the corner map's. */
const SIDE = 6;

const MIDDLE = { u: 0.5, v: 0.5 };

/** What the player's map has around `room`, which is at its middle. */
export function RoomMap({ room, lots, label }: InRoomOf & WithLots & Labeled) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const atlas = plantedAtlas();
    const draw = drawingOf(atlas, lots);
    const redraw = (): void => {
      draw(canvas, null, centredOn(room, MIDDLE, SIDE));
    };
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    // A browser that keeps no map has none of a floor not walked since the page opened.
    atlas.read(room.n).then(redraw).catch(reportError);
    return () => {
      observer.disconnect();
    };
  }, [room, lots]);
  return <MapCanvas ref={canvasRef} isInset aria-label={label} />;
}
