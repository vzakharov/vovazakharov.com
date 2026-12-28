'use client';

import { useEffect, useRef, useState } from 'react';

import type { Labeled } from '@/kernel/shared/typings';

import { type Look, PLAY_QUERY } from '@/island/shared/play';
import {
  type HintShowing,
  LOOK_HINT_FADE_SECONDS,
  LOOK_HINT_LIT_SECONDS,
} from '@/island/features/eye';

import COPY from '../config/messages/en.json';
import { parsePlace } from '../lib/place-hash';
import { withoutOf } from '../lib/without';
import { installDiagnostics, type Panel } from './diagnostics';
import { DiagnosticsPanel } from './diagnostics-panel';
import classes from './island.module.scss';
import { mountIslandScene } from './island-scene';
import { LookButton } from './look-button';
import { installPlayHook } from './play-hook';

/** The island's scene, filling the viewport: the element its painter's canvas sits in. */
export function IslandCanvas({ label }: Labeled) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const [hint, setHint] = useState<HintShowing | undefined>();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [rate, setRate] = useState<string | null>(null);
  const [look, setLook] = useState<Look>('plain');
  /** The scene's `stepLook` once mounted, and never under play, whose frames must not carry the button. */
  const [stepLook, setStepLook] = useState<(() => void) | null>(null);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;

  useEffect(() => {
    const element = hostRef.current;
    if (element === null) return;
    const play = new URLSearchParams(globalThis.location.search).has(
      PLAY_QUERY,
    );
    // Throws on a misspelt `?without=`, which React hands the error boundary.
    const without = withoutOf(globalThis.location.search);
    const hashPlace = () => parsePlace(globalThis.location.hash);
    const { world, pose } = hashPlace();
    const scene = mountIslandScene(element, {
      world,
      pose,
      play,
      without,
      onError: setFailure,
      onLookHint: setHint,
      onLook: setLook,
    });
    if (!play) setStepLook(() => scene.stepLook);
    const onHashChange = () => {
      const next = hashPlace();
      scene.setWorld(next.world);
      if (next.pose !== undefined) scene.placeAt(next.pose);
    };
    globalThis.addEventListener('hashchange', onHashChange);
    const uninstallDiagnostics = play
      ? null
      : installDiagnostics(scene, element, setPanel, setRate);
    const uninstallPlay = play ? installPlayHook(scene) : null;
    return () => {
      globalThis.removeEventListener('hashchange', onHashChange);
      uninstallDiagnostics?.();
      uninstallPlay?.();
      setStepLook(null);
      scene.dispose();
    };
  }, []);

  return (
    <>
      <div
        ref={hostRef}
        className={classes['island']}
        role="application"
        aria-label={label}
      />
      <output className={classes['lookHint']} aria-live="polite">
        {hint === undefined ? null : (
          // Keyed by the showing, so each one starts its fade afresh.
          <span
            key={hint.since}
            className={classes['lookHintShown']}
            style={{
              animationDelay: `${String(LOOK_HINT_LIT_SECONDS)}s`,
              animationDuration: `${String(LOOK_HINT_FADE_SECONDS)}s`,
            }}
          >
            <span className={classes['hintKeys']}>
              {COPY.look[hint.hint].keys}
            </span>
            <span className={classes['hintTouch']}>
              {COPY.look[hint.hint].touch}
            </span>
          </span>
        )}
      </output>
      {panel === null ? null : <DiagnosticsPanel {...panel} />}
      {rate === null ? null : <p className={classes['frameRate']}>{rate}</p>}
      {stepLook === null ? null : (
        <LookButton {...{ look }} onStep={stepLook} />
      )}
    </>
  );
}
