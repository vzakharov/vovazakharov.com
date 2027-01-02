'use client';

import { useCallback, useState } from 'react';

import type { AccountWorded } from '@/cube/widgets/account-window';

import type { COPY } from '../../../copy';
import { CubeCanvas, useWaking, Veil } from '../../../play';
import { type Start, startsItself, useUrl, writeNowhere } from '../../../start';
import { StartMenu, type WithCopyrightYears } from './start-menu';
import { useWelcome } from './use-welcome';

const urlStarts = (): boolean =>
  startsItself(
    new URLSearchParams(globalThis.location.search),
    globalThis.location.hash.slice(1),
  );

/**
 * The start menu, then the walk, which Escape pauses under the menu again.
 * The static HTML is the menu; a URL saying where the walk starts passes it
 * by, at hydration or once its fragment changes, and so does the player's death.
 */
export function CubeStart(
  copy: typeof COPY & AccountWorded & WithCopyrightYears,
) {
  const passedBy = useUrl(urlStarts);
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
  const { line: woken, isBringing } = useWaking(onGone, awaitsPlace);
  const isBrought = isBringing && !isWalking;
  if (awaitsDeath || isDue || isBrought)
    return <Veil veiled="loading" copy={copy.veil} />;
  if (!isWalking) return <StartMenu {...copy} {...{ onWalk, onGone }} />;
  return (
    <>
      <CubeCanvas
        {...copy}
        {...{ paused, gone, woken }}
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
