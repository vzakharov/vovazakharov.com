import { smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import type { Loud } from '@/sound/shared/signal';

import type { RoomCue } from '@/cube/shared/lib/acoustics';
import type { FromRoom } from '@/cube/features/happenings';

import type { Limbs } from './dancing-one-pose';

/** Seconds from one beat of its feet to the next. */
export const TAP_EVERY = 0.44;

/** What a foot does with a beat, back in its place by the end of it. */
const STEP_KINDS = [
  'tap',
  'heel',
  'kick',
  'cross',
  'hop',
  'brush',
  'tap',
  'rest',
] as const;
type Step = (typeof STEP_KINDS)[number];

/** A step, and the foot it is done with. */
export type Stepped = { does: Step; foot: 'left' | 'right' };

const Chances = roll.struct({
  even: roll.over(
    roll.key({ night: roll.int, number: roll.int, nth: roll.int }),
    roll.struct({
      step: roll.pick(STEP_KINDS.length),
      foot: roll.pick(2),
      share: roll.uniform(0, 1),
    }),
  ),
});

const word = pathHash('0');
const chances = rollWith(Chances, (path) =>
  word(`cube/creatures/dancing-one/${path}`),
);

/** The chances of one number of one night. */
export type Dice = {
  step: (nth: number) => Stepped;
  share: (nth: number) => number;
};

export const diceOf = (night: number, number: number): Dice => {
  const at = (nth: number) => chances.even.at({ night, number, nth });
  return {
    step: (nth) => {
      const { step, foot } = at(nth);
      return {
        does: STEP_KINDS[step] ?? 'tap',
        foot: foot === 0 ? 'left' : 'right',
      };
    },
    share: (nth) => at(nth).share,
  };
};

/** `step` done as big as `size`, `phase` of the way through its beat: every limb is where it was at 0 and 1. */
export function limbsOf(
  { does, foot }: Stepped,
  phase: number,
  size = 1,
): Partial<Limbs> {
  const up = 4 * phase * (1 - phase) * size;
  const out = Math.sin(Math.PI * phase) ** 2 * size;
  const [ahead, high, aside] = [
    `${foot}Ahead`,
    `${foot}Up`,
    `${foot}Aside`,
  ] as const;
  switch (does) {
    case 'tap': {
      return { [ahead]: 16 * out, [high]: 34 * up };
    }
    case 'heel': {
      return { [ahead]: 92 * out, [high]: 22 * up };
    }
    // As the one foot is drawn: flung out to its side.
    case 'kick': {
      return { [aside]: 135 * out, [high]: 88 * out, [ahead]: 12 * out };
    }
    case 'cross': {
      return { [aside]: -92 * out, [ahead]: 58 * out, [high]: 30 * up };
    }
    case 'hop': {
      return { leftUp: 62 * up, rightUp: 62 * up, [aside]: 26 * out };
    }
    case 'brush': {
      return {
        [ahead]: 80 * Math.sin(2 * Math.PI * phase) * size,
        [high]: 18 * up,
      };
    }
    case 'rest': {
      return {};
    }
    default: {
      throw new TypeError(`Not a step: ${String(does satisfies never)}`);
    }
  }
}

/** One foot after the other, a beat to each: how they get anywhere. */
export const walking = (beat: number): Stepped => ({
  does: 'tap',
  foot: beat % 2 === 0 ? 'left' : 'right',
});

/** What `steps` has the limbs do at `t`, as big as `size`. */
export function dancing(
  steps: (beat: number) => Stepped | null,
  t: number,
  size = 1,
): Partial<Limbs> {
  const beat = Math.floor(t / TAP_EVERY);
  const step = steps(beat);
  return step === null ? {} : limbsOf(step, t / TAP_EVERY - beat, size);
}

/** What is heard of something struck, and where in the room. */
type Stroke = FromRoom<RoomCue> & Loud;

/** One struck `landsAt` a second of its number. */
export type Struck = Stroke & { landsAt: number };

/** How long after it a stroke still sounds, in seconds. */
export const RINGS_FOR = 0.6;

/** The strokes of `steps` that still sound at `t`: a step is heard as it lands. */
export function landed(
  steps: (beat: number) => Stepped | null,
  t: number,
  { cue, loudness, source }: Stroke,
): Struck[] {
  const now = Math.floor(t / TAP_EVERY);
  return [now, now - 1].flatMap((beat) => {
    if (beat < 1) return [];
    const done = steps(beat - 1);
    if (done === null || done.does === 'rest') return [];
    const loud = done.does === 'hop' ? 1.5 : 1;
    return [
      { landsAt: beat * TAP_EVERY, cue, loudness: loudness * loud, source },
    ];
  });
}

/** 0 before `from`, 1 after `to`, eased between. */
export const easing = (t: number, from: number, to: number): number =>
  smooth((t - from) / (to - from));

/** 1 between the times `[on, full, less, off]`, eased up to it and down from it. */
export const during = (
  t: number,
  [on, full, less, off]: readonly [number, number, number, number],
): number => easing(t, on, full) * (1 - easing(t, less, off));

/** What `of` makes of each of `times`, all together. */
export function summed(
  times: readonly number[],
  of: (when: number) => number,
): number {
  let sum = 0;
  for (const when of times) sum += of(when);
  return sum;
}
