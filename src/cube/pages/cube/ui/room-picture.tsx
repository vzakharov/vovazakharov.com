import { useEffect, useRef, useState } from 'react';

import { pick } from '@/kernel/shared/lib/collections';
import type { Labeled } from '@/kernel/shared/typings';

import type { Lots, Posed } from '@/cube/entities/world';

import type COPY from '../config/messages/en.json';
import { openRoomPictures, type RoomPictures } from './room-pictures';
import { world } from './use-world';
import classes from './your-rooms.module.scss';

/** The pictures of the rooms: null until they are opened, and `none` in a browser that draws none. */
type Pictures = RoomPictures | 'none' | null;

/** What a picture is hung by. */
export type WithPictures = { pictures: Pictures };

/** Opens the pictures of rooms for as long as whoever calls is there. */
export function usePictures(
  copy: (typeof COPY)['offer'],
  lots: () => Lots,
): Pictures {
  const [pictures, setPictures] = useState<Pictures>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;
  useEffect(() => {
    let opened: RoomPictures | null = null;
    let isLeft = false;
    openRoomPictures({
      copy,
      ...pick(world, 'altered'),
      lots,
      onError: setFailure,
    })
      .then((pictured) => {
        if (isLeft) {
          pictured?.dispose();
          return;
        }
        opened = pictured;
        setPictures(pictured ?? 'none');
      })
      .catch(setFailure);
    return () => {
      isLeft = true;
      opened?.dispose();
    };
  }, [copy, lots]);
  return pictures;
}

/** The picture of what `pose` sees, moving where it `isLive`. */
export function RoomPicture({
  pictures,
  label,
  pose,
  isLive = false,
}: Posed & Labeled & WithPictures & { isLive?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || pictures === null || pictures === 'none') return;
    return pictures.hang(canvas, pose, isLive);
  }, [pictures, pose, isLive]);
  if (pictures === 'none') return null;
  return (
    <canvas ref={canvasRef} className={classes['picture']} aria-label={label} />
  );
}
