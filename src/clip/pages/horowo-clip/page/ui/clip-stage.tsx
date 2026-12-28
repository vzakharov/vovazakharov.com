'use client';

import { useEffect, useRef } from 'react';

import type { WithAudio } from '@/kernel/shared/typings';

import { mountPlayer } from '../../player';
import { readMode } from '../../stage';
import { cutFor } from '../../story';
import COPY from '../config/messages/en.json';
import styles from './horowo-clip.module.scss';

/** The canvas the clip plays on, against the song at `audio`, the story's ident still at `ident`. */
export function ClipStage({ audio, ident }: WithAudio & { ident: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { search } = globalThis.location;
    let stop: (() => void) | undefined;
    let gone = false;
    cutFor(search, ident)
      .then((cut) => {
        if (!gone) stop = mountPlayer(canvas, readMode(search), cut, audio);
      })
      .catch((error: unknown) => {
        globalThis.reportError(error);
      });
    return () => {
      gone = true;
      stop?.();
    };
  }, [audio, ident]);
  return (
    <canvas
      ref={canvasRef}
      className={styles['stage']}
      aria-label={COPY.stage}
    />
  );
}
