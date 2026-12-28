'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';

import type { AccountWorded } from '@/cube/widgets/account-window';

import type COPY from '../config/messages/en.json';
import { type Start, startsItself, writeNowhere } from '../lib/start';
import { CubeCanvas } from './cube-canvas';
import { StartMenu, type WithCopyrightYears } from './start-menu';
import { useWelcome } from './use-welcome';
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
  /** Whether the menu's first button was pressed, the walk waiting till it is known where it goes on from. */
  const [pressed, setPressed] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [paused, setPaused] = useState(false);
  /** Where the player's last trip to a room of theirs came out. */
  const [gone, setGone] = useState<Start | null>(null);
  const isWalking = passedBy || chosen;
  const onDeath = useCallback(() => {
    setChosen(true);
    setPaused(false);
  }, []);
  const { awaitsDeath, awaitsPlace } = useWelcome(onDeath, isWalking);
  const isDue = pressed && !isWalking;
  if (isDue && !awaitsPlace) setChosen(true);
  const onWalk = () => {
    setPressed(true);
  };
  const onGone = (start: Start) => {
    writeNowhere();
    setGone(start);
    setChosen(true);
    setPaused(false);
  };
  if (awaitsDeath || isDue) return <Veil veiled="loading" copy={copy.veil} />;
  if (!isWalking) return <StartMenu {...copy} {...{ onWalk, onGone }} />;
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
          {...{ onWalk, onGone }}
          onResume={() => {
            setPaused(false);
          }}
        />
      )}
    </>
  );
}
