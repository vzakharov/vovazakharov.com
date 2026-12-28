'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import type { AccountWorded } from '@/cube/widgets/account-window';

import type COPY from '../config/messages/en.json';
import {
  type Start,
  startsItself,
  writeAwake,
  writeNowhere,
} from '../lib/start';
import { cover } from './covered';
import { CubeCanvas } from './cube-canvas';
import { StartMenu, type WithCopyrightYears } from './start-menu';
import { useDeathFirst } from './use-death-first';
import { Veil } from './veil';

const onHashChange = (onChange: () => void): (() => void) => {
  globalThis.addEventListener('hashchange', onChange);
  return () => {
    globalThis.removeEventListener('hashchange', onChange);
  };
};

const urlStarts = (): boolean =>
  startsItself(
    new URLSearchParams(globalThis.location.search),
    globalThis.location.hash.slice(1),
  );

const menuFirst = (): boolean => false;

/**
 * The start menu, then the walk, which Escape pauses under the menu again.
 * The static HTML is the menu; a URL saying where the walk starts passes it
 * by, at hydration or once its fragment changes, and so does the player's death.
 */
export function CubeStart(
  copy: typeof COPY & AccountWorded & WithCopyrightYears,
) {
  const passedBy = useSyncExternalStore(onHashChange, urlStarts, menuFirst);
  const [chosen, setChosen] = useState(false);
  const [paused, setPaused] = useState(false);
  /** Where the player's last trip to a room of theirs came out. */
  const [gone, setGone] = useState<Start | null>(null);
  const isWalking = passedBy || chosen;
  useEffect(() => (paused ? cover() : undefined), [paused]);
  const onDeath = useCallback(() => {
    setChosen(true);
    setPaused(false);
  }, []);
  const asking = useDeathFirst(onDeath, isWalking);
  const onStart = (awake: boolean) => {
    if (awake) writeAwake();
    setChosen(true);
  };
  const onGone = (start: Start) => {
    writeNowhere();
    setGone(start);
    setChosen(true);
    setPaused(false);
  };
  if (asking) return <Veil veiled="loading" copy={copy.veil} />;
  if (!isWalking) return <StartMenu {...copy} {...{ onStart, onGone }} />;
  return (
    <>
      <CubeCanvas
        {...copy}
        {...{ paused, gone }}
        onMenu={() => {
          setPaused(true);
        }}
      />
      {paused && (
        <StartMenu
          {...copy}
          {...{ onStart, onGone }}
          onResume={() => {
            setPaused(false);
          }}
        />
      )}
    </>
  );
}
