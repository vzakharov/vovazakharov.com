'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import { pick } from '@/kernel/shared/lib/collections';
import { asError } from '@/kernel/shared/lib/error-class';
import type { Labeled } from '@/kernel/shared/typings';

import type { Told } from '@/tsim-demo/entities/race';

import { ControlsHelp } from './controls-help';
import { RaceNews } from './race-news';
import { mountStage, type Stage } from './stage';
import classes from './tsim-demo.module.scss';

/** Whether the address asks for the colours of the paper's figures, with `?palette=paper`. */
const asksForPaper = (): boolean =>
  new URLSearchParams(globalThis.location.search).get('palette') === 'paper';

function unsubscribeNothing(): void {
  // Nothing was subscribed to.
}

/** An address stays what it is while its page is open. */
const unchanging = () => unsubscribeNothing;

const TRAFFIC = [
  { times: 1, name: 'Normal' },
  { times: 2, name: 'Double' },
  { times: 3, name: '3 times' },
];

const SPEED = { min: 0.4, max: 2.2, step: 0.1 };

const GO = {
  ready: 'Race',
  on: 'Race',
  paused: 'Carry on',
  over: 'Race again',
};

const BEFORE: Told = {
  phase: 'ready',
  sky: '',
  news: null,
  lessons: { you: 0, friend: 0 },
  changes: { added: 0, removed: 0 },
};

/** The race itself: the picture, the sentence over it and what you can set. */
export function RaceStage({ label }: Labeled) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const [shown, setShown] = useState(BEFORE);
  const [failure, setFailure] = useState<Error | null>(null);
  const onPaper = useSyncExternalStore(unchanging, asksForPaper, () => false);
  const id = useId();
  const [speed, setSpeed] = useState(1);
  const [traffic, setTraffic] = useState(1);
  const { phase, sky, news } = shown;
  const racing = phase === 'on';

  useEffect(() => {
    const canvas = canvasRef.current;
    const field = fieldRef.current;
    const heading = headingRef.current;
    if (!canvas || !field || !heading) return;
    const stage = mountStage({
      canvas,
      field,
      heading,
      onPaper,
      onShow: setShown,
      onError: (error) => {
        setFailure(asError(error));
      },
    });
    stageRef.current = stage;
    return () => {
      stageRef.current = null;
      stage.dispose();
    };
  }, [onPaper]);
  // Thrown while rendering, so the route's error boundary shows it.
  if (failure !== null) throw failure;

  return (
    <section
      className={classes['hero']}
      data-racing={racing || undefined}
      data-paper={onPaper || undefined}
    >
      <div className={classes['stage']}>
        <canvas
          ref={canvasRef}
          className={classes['canvas']}
          aria-label={label}
        />
        <h1 ref={headingRef} className={classes['sky']}>
          There’s something inside me{sky}
        </h1>
        <p className={classes['note']} aria-live="polite">
          {news === null ? (
            <ControlsHelp />
          ) : (
            <RaceNews {...pick(shown, 'lessons', 'changes')} {...{ news }} />
          )}
        </p>
        <p className={classes['upright']}>
          <b>Turn your phone sideways to race.</b> If nothing happens, switch
          off the rotation lock or open this page in your browser.
        </p>
        <div ref={fieldRef} className={classes['field']}>
          <button
            type="button"
            className={classes['go']}
            hidden={racing}
            onClick={() => stageRef.current?.go()}
          >
            {GO[phase]}
          </button>
        </div>
      </div>
      <div className={classes['bar']}>
        <label className={classes['speed']} htmlFor={`${id}-speed`}>
          Speed
          <input
            id={`${id}-speed`}
            type="range"
            {...SPEED}
            value={speed}
            onChange={({ target }) => {
              setSpeed(target.valueAsNumber);
              stageRef.current?.setSpeed(target.valueAsNumber);
            }}
          />
        </label>
        <fieldset className={classes['traffic']}>
          <legend>Traffic</legend>
          {TRAFFIC.map(({ times, name }) => (
            <label key={times} htmlFor={`${id}-${String(times)}`}>
              <input
                aria-label={name}
                id={`${id}-${String(times)}`}
                type="radio"
                name="traffic"
                checked={traffic === times}
                onChange={() => {
                  setTraffic(times);
                  stageRef.current?.setTraffic(times);
                }}
              />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
        <button
          type="button"
          className={classes['pause']}
          hidden={!racing}
          onClick={() => stageRef.current?.pause()}
        >
          Pause
        </button>
      </div>
    </section>
  );
}
