'use client';

import { useEffect, useRef } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import { onRefit } from '@/cube/shared/fit-canvas';
import type { InRoomOf } from '@/cube/entities/world';

import { MapCanvas } from '../../canvas';
import { centredOn, plantedAtlas } from '../../chart';
import { drawingOf, onMapStyle, type Told } from '../../drawing';

/** The pixels a room's side takes, on every floor: a third of the corner map's, before that is stretched. */
const SIDE = 6;

const MIDDLE = { u: 0.5, v: 0.5 };

/** What the player's map has around `room`, which is at its middle. */
export function RoomMap({
  room,
  lots,
  deeds,
  isLaid,
  isHeld,
  label,
}: InRoomOf & Told & Labeled) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    const atlas = plantedAtlas();
    const draw = drawingOf(atlas, { lots, deeds, isLaid, isHeld });
    let frame = 0;
    const redraw = (): void => {
      cancelAnimationFrame(frame);
      const isWhole = draw(canvas, null, centredOn(room, MIDDLE, SIDE));
      if (!isWhole) frame = requestAnimationFrame(redraw);
    };
    const refits = onRefit(canvas, redraw);
    const unhear = onMapStyle(redraw);
    // A browser that keeps no map has none of a floor not walked since the page opened.
    atlas.read(room.n).then(redraw).catch(reportError);
    return () => {
      refits.dispose();
      unhear();
      cancelAnimationFrame(frame);
    };
  }, [room, lots, deeds, isLaid, isHeld]);
  return <MapCanvas ref={canvasRef} isInset aria-label={label} />;
}
