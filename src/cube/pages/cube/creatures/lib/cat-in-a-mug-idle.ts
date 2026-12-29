import { clamp01 } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { RoomCue } from '@/cube/shared/lib/acoustics';

import {
  AS_DRAWN,
  easing,
  type Gesture,
  type Stance,
} from './cat-in-a-mug-pose';

const { PI, sin, abs, floor } = Math;

/** A sound of its own: what, how many seconds into what it does, and how loud. */
type Cry = readonly [cue: RoomCue, after: number, loudness: number];

/** A thing it does, `t` seconds into the `lasts` it takes: how it holds itself, from how it would `idle`, and what is heard. */
export type Act = {
  pose: (idle: Stance, t: number, lasts: number) => Stance;
  sounds: readonly Cry[];
};

/** Seconds of a look one way, before the next. */
const LOOKS = 3.7;
const glances = rollWith(
  roll.over(
    roll.key({ beat: roll.int }),
    roll.struct({
      right: roll.uniform(-1, 1),
      up: roll.uniform(-0.6, 0.8),
      blink: roll.uniform(0.6, 3),
      twitch: roll.uniform(0, 1),
      ear: roll.uniform(1, 3),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/cat-in-a-mug/glance/${path}`),
);

/** A bump of height 1 `wide` seconds across about `at`. */
export const blip = (t: number, at: number, wide: number): number =>
  clamp01(1 - abs(t - at) / (wide / 2));

/** Standing about at `t` seconds of the night, `brimful` so far and as `wet`: it breathes, blinks and looks, the cat lifted by the water and its ears telling what it thinks of that. */
export function idling(t: number, brimful: number, wet: number): Stance {
  const beat = floor(t / LOOKS);
  const into = t - beat * LOOKS;
  const [last, now] = [glances.at({ beat: beat - 1 }), glances.at({ beat })];
  const over = easing(into, 0, 0.35);
  const right = last.right + (now.right - last.right) * over;
  const up = last.up + (now.up - last.up) * over;
  const twitch = now.twitch < 0.4 ? blip(into, now.ear, 0.28) : 0;
  const breath = sin((2 * PI * t) / 4.4);
  return {
    ...AS_DRAWN,
    head: [0, 78 * brimful + 4 * breath, 0],
    nod: [0, 0.22 * right, 0.03 * breath],
    ears: [
      -0.55 * wet + (0.6 + 0.3 * wet) * twitch,
      -0.4 * wet + 0.35 * twitch,
      0,
    ],
    eyes: [1 - 0.96 * blip(into, now.blink, 0.24), right, up],
    paw: [298 + 7 * breath, 470, 35],
  };
}

/** Everything of the cat that says it would rather not. */
export const CROSS: Gesture = { ears: [-1, -0.8, 0] };

/** Shaking the water off, as a cat does, the mug with it, `t` seconds from the start of it. */
export const shaken = (t: number): Gesture => ({
  lean: [0, 0, 0.2 * sin(2 * PI * 4.5 * t)],
  nod: [0.1, -0.5 * sin(2 * PI * 4.5 * t), 0.2 * sin(2 * PI * 4.5 * t + 1)],
  ears: [
    -0.6 + 0.5 * sin(2 * PI * 4.5 * t),
    -0.6 - 0.5 * sin(2 * PI * 4.5 * t),
    0,
  ],
  eyes: [0, 0, 0],
});

/** The seconds at which each thing in an act happens, for those who show the water. */
export const FILLING = { opens: 7, brims: 28, over: 34, shuts: 60, still: 64 };
export const POURS = { from: 12, to: 25 };
export const LAPS = { first: 8, every: 5.2, count: 9 };
/** When the cat, wet, shakes itself, and for how long: once the tap is shut, and once the mug is poured out. */
export const SHAKES = { lasts: 2.4, fill: 68, pour: 33 } as const;
/** How long the dryer blows. */
export const BLOWS = { from: 6, to: 46 };
