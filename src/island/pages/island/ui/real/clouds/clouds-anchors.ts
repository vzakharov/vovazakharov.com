import type { Timed } from '@/kernel/shared/typings';

import type { Eyed } from '@/island/shared/frame';
import { R } from '@/island/shared/globe';

import { ANCHORED, CROSS_TURN, PERIODS, WIND } from './clouds-numbers';

/** `value` taken into `[0, period)`. */
const into = (value: number, period: number) =>
  ((value % period) + period) % period;

/** The bends stand still; the clouds they bend drift with the wind. */
const DRIFTING: ReadonlySet<(typeof ANCHORED)[number]> = new Set([
  'body',
  'swell',
  'fine',
  'crossed',
]);

/** `point` in the crossed swell's frame. */
const crossed = (point: readonly number[]) =>
  CROSS_TURN.map((row) =>
    row.reduce((sum, along, at) => sum + along * (point[at] ?? 0), 0),
  );

/**
 * Seconds the wind takes to carry the deck once round the planet, east about
 * the pole: a turn rather than a distance, so the clock is wrapped into it
 * and the drift stays within a float32 at any date.
 */
export const DECK_TURN = (2 * Math.PI * R) / Math.hypot(...WIND);

/** Floats in the block: a vec4 an anchor, the drifted eye, the turn. */
export const ANCHOR_FLOATS = 4 * (ANCHORED.length + 2);

/**
 * Fills `block` for a view as `CloudsBlock` lays it out: where the eye lies
 * on each period (the crossed swell's along its own frame's axes), the eye in
 * the deck's frame, and the turn that takes a point into that frame.
 */
export function packAnchors(
  block: Float32Array,
  { eye, seconds }: Eyed & Readonly<Timed>,
): void {
  const angle = (2 * Math.PI * into(seconds, DECK_TURN)) / DECK_TURN;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [x, y, z] = eye;
  const turned = [cos * x - sin * z, y, sin * x + cos * z];
  for (const [index, name] of ANCHORED.entries()) {
    const drifts = DRIFTING.has(name);
    const period = PERIODS[name];
    const held = drifts ? turned : eye;
    const lies = (name === 'crossed' ? crossed(held) : held).map((along) =>
      into(along, period),
    );
    block.set([...lies, drifts ? 1 : 0], 4 * index);
  }
  block.set([...turned, 0, cos, sin], 4 * ANCHORED.length);
}
