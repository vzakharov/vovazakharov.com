'use client';

import { useState, useSyncExternalStore } from 'react';

import type COPY from '../config/messages/en.json';
import { NOBODY_SIGNED_IN } from '../lib/nobody';
import { startsItself, writeAwake } from '../lib/start';
import { CubeCanvas } from './cube-canvas';
import { StartMenu, type WithCopyrightYears } from './start-menu';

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
 * by, at hydration or once its fragment changes.
 */
export function CubeStart(copy: typeof COPY & WithCopyrightYears) {
  const passedBy = useSyncExternalStore(onHashChange, urlStarts, menuFirst);
  const [chosen, setChosen] = useState(false);
  const [paused, setPaused] = useState(false);
  const onStart = (awake: boolean) => {
    if (awake) writeAwake();
    setChosen(true);
  };
  if (!passedBy && !chosen) return <StartMenu {...copy} {...{ onStart }} />;
  return (
    <>
      <CubeCanvas
        {...copy}
        {...{ paused }}
        world={NOBODY_SIGNED_IN}
        onMenu={() => {
          setPaused(true);
        }}
      />
      {paused && (
        <StartMenu
          {...copy}
          {...{ onStart }}
          onResume={() => {
            setPaused(false);
          }}
        />
      )}
    </>
  );
}
