'use client';

import { useEffect, useRef } from 'react';

import type { WithAudio } from '@/kernel/shared/typings';

import COPY from '../config/messages/en.json';
import { readMode } from '../lib/stage-fit';
import { cutFor } from './cuts';
import styles from './horowo-clip.module.scss';
import { mountPlayer } from './player';

/** The canvas the clip plays on, against the song at `audio`. */
export function ClipStage({ audio }: WithAudio) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    const { search } = globalThis.location;
    return mountPlayer(
      canvasRef.current,
      readMode(search),
      cutFor(search),
      audio,
    );
  }, [audio]);
  return (
    <canvas
      ref={canvasRef}
      className={styles['stage']}
      aria-label={COPY.stage}
    />
  );
}
