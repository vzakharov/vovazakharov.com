import type { CanDispose, Pausing } from '@/kernel/shared/typings';

import { clamp } from '@/scene/shared/lib/ease';

import {
  advance,
  fogBank,
  type Frame,
  frameOf,
  type Look,
  newRace,
  PACE,
  paintRace,
  PALETTES,
  setMidway,
  setTraffic,
  type Told,
} from '@/tsim-demo/entities/race';

import { LETTERING } from '../config/copy';
import { bindControls } from './controls';

export type StageParts = {
  canvas: HTMLCanvasElement;
  /** The part of the canvas the track fills. The rest is under the heading. */
  field: HTMLElement;
  /** What is set in the brain's own voice, whose font its words on the track take. */
  heading: HTMLElement;
  /** Drawn in a paper's colours rather than the game's. */
  onPaper: boolean;
  onShow: (told: Told) => void;
  onError: (error: unknown) => void;
};

export type Stage = CanDispose &
  Pausing & {
    /** Starts a new race, or carries on with the one that is paused. */
    go: () => void;
    setSpeed: (speed: number) => void;
    setTraffic: (traffic: number) => void;
  };

/** A race nobody has run: with other players in it, its number would be the one thing they all have to be sent. */
const anyRace = (): string => String(Math.floor(Math.random() * 2 ** 32));

/** The longest step a race takes at once, in seconds, so that a stutter doesn't throw you forward. */
const LONGEST_STEP = 0.04;

/** Runs races on a canvas until disposed. */
export function mountStage({
  canvas,
  field,
  heading,
  onPaper,
  onShow,
  onError,
}: StageParts): Stage {
  const brush = canvas.getContext('2d');
  if (!brush) throw new Error('This browser has no 2D canvas');
  const low = globalThis.matchMedia('(max-height: 520px)');
  const upright = globalThis.matchMedia(
    '(pointer: coarse) and (orientation: portrait) and (max-width: 700px)',
  );
  const dark = globalThis.matchMedia('(prefers-color-scheme: dark)');
  const touch = globalThis.matchMedia('(pointer: coarse)').matches;
  const { fog: fogInk } = PALETTES[onPaper ? 'paper-light' : 'night'];
  const fog = fogInk === null ? null : fogBank(fogInk);

  const measure = (): Frame =>
    frameOf(
      canvas.clientWidth,
      canvas.clientHeight,
      field.offsetTop + (low.matches ? 22 : 34),
      field.clientHeight - (low.matches ? 74 : 92),
    );
  const lookNow = (): Look => ({
    palette:
      PALETTES[
        onPaper ? (dark.matches ? 'paper-dark' : 'paper-light') : 'night'
      ],
    fog,
    wordFont: getComputedStyle(heading).fontFamily,
    labelFont: getComputedStyle(canvas).fontFamily,
    numbersAt: low.matches ? 32 : 42,
    progressAt: low.matches ? 14 : 20,
    says: touch ? LETTERING.touch : LETTERING.keys,
  });

  let race = newRace(measure(), anyRace());
  setMidway(race);
  let look = lookNow();
  let speed = 1;
  let last = 0;
  let frame = 0;

  const paint = () => {
    paintRace(brush, race, look);
  };
  const show = () => {
    const { phase, sky, news, lessons } = race;
    onShow({ phase, sky, news, lessons: { ...lessons } });
  };
  const size = () => {
    const sharp = Math.min(2, globalThis.devicePixelRatio || 1);
    race.view = measure();
    look = lookNow();
    canvas.width = race.view.across * sharp;
    canvas.height = race.view.fullHeight * sharp;
    brush.setTransform(sharp, 0, 0, sharp, 0, 0);
    if (race.phase !== 'on') paint();
  };
  const stop = () => {
    race.phase = 'paused';
    show();
  };
  const run = (now: number) => {
    if (race.phase !== 'on') return;
    const step = clamp((now - last) / 1000, 0, LONGEST_STEP);
    last = now;
    const told = race.news;
    advance(race, step * PACE * speed);
    paint();
    if (race.news !== told) show();
    frame = requestAnimationFrame(run);
  };
  const controls = bindControls(canvas, {
    race: () => race,
    onAim: () => {
      if (race.phase !== 'on') paint();
    },
    onPause: () => {
      stop();
    },
  });
  const pause = () => {
    if (race.phase !== 'on') return;
    controls.release();
    stop();
  };
  const go = () => {
    controls.release();
    if (race.phase !== 'paused') {
      race = newRace(measure(), anyRace(), race.traffic);
    }
    race.phase = 'on';
    show();
    last = performance.now();
    frame = requestAnimationFrame(run);
  };

  const hide = () => {
    if (document.hidden) pause();
  };
  document.addEventListener('visibilitychange', hide);
  upright.addEventListener('change', pause);
  dark.addEventListener('change', size);
  const resized = new ResizeObserver(size);
  resized.observe(canvas);
  resized.observe(field);
  const seen = new IntersectionObserver((entries) => {
    if (entries.some((entry) => !entry.isIntersecting)) pause();
  });
  seen.observe(field);
  // Lettering painted before its font has loaded is in another one.
  document.fonts.ready.then(size).catch(onError);

  return {
    go,
    pause,
    setSpeed: (next) => {
      speed = next;
    },
    setTraffic: (traffic) => {
      setTraffic(race, traffic);
      if (race.phase !== 'on') paint();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      controls.dispose();
      document.removeEventListener('visibilitychange', hide);
      upright.removeEventListener('change', pause);
      dark.removeEventListener('change', size);
      resized.disconnect();
      seen.disconnect();
    },
  };
}
