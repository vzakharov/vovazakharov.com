import { useEffect, useRef, useState } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import { world } from '@/cube/widgets/session';

import type { Selling } from '../../../room';
import {
  openRoomPictures,
  type RoomPictures,
  type Taken,
} from '../../pictures';
import { lots } from '../lib/lots';
import classes from './room-picture.module.scss';

/** The pictures of the rooms: null until they are opened, and `none` in a browser that draws none. */
type Pictures = RoomPictures | 'none' | null;

/** What a picture is hung by. */
type WithPictures = { pictures: Pictures };

/** Opens the pictures of rooms for as long as whoever calls is there. */
export function usePictures(copy: Selling['copy']): Pictures {
  const [pictures, setPictures] = useState<Pictures>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;
  useEffect(() => {
    let opened: RoomPictures | null = null;
    let isLeft = false;
    openRoomPictures(
      {
        copy,
        lots,
        onError: setFailure,
      },
      world,
    )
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
  }, [copy]);
  return pictures;
}

/** The picture of `take`, moving where it `isLive`. */
export function RoomPicture({
  pictures,
  label,
  take,
  isLive = false,
}: Labeled & WithPictures & Taken & { isLive?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || pictures === null || pictures === 'none') return;
    return pictures.hang(canvas, take, isLive);
  }, [pictures, take, isLive]);
  if (pictures === 'none') return null;
  return (
    <canvas ref={canvasRef} className={classes['picture']} aria-label={label} />
  );
}
