'use client';

import { useState, useSyncExternalStore } from 'react';

import type COPY from '../config/messages/en.json';
<<<<<<< HEAD
import { startsItself, writeAwake } from '../lib/start';
=======
import { startsItself } from '../lib/start';
>>>>>>> origin/main
import { CubeCanvas } from './cube-canvas';
import { StartMenu, type WithCopyrightYears } from './start-menu';

const onHashChange = (onChange: () => void): (() => void) => {
  globalThis.addEventListener('hashchange', onChange);
  return () => {
    globalThis.removeEventListener('hashchange', onChange);
  };
};

<<<<<<< HEAD
/** Whether this page's URL already says where the walk starts. */
=======
>>>>>>> origin/main
const urlStarts = (): boolean =>
  startsItself(
    new URLSearchParams(globalThis.location.search),
    globalThis.location.hash.slice(1),
  );

const menuFirst = (): boolean => false;

/**
 * The start menu, then the walk. The static HTML is the menu; a URL saying
 * where the walk starts passes it by, at hydration or once its fragment
 * changes.
 */
export function CubeStart(copy: typeof COPY & WithCopyrightYears) {
  const passedBy = useSyncExternalStore(onHashChange, urlStarts, menuFirst);
  const [chosen, setChosen] = useState(false);
  if (passedBy || chosen) return <CubeCanvas {...copy} />;
  return (
    <StartMenu
      {...copy}
<<<<<<< HEAD
      onStart={(awake) => {
        if (awake) writeAwake();
=======
      onStart={() => {
>>>>>>> origin/main
        setChosen(true);
      }}
    />
  );
}
