import { keptIn } from '@/kernel/shared/cache';
import type { Stamped } from '@/kernel/shared/typings';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import { plus, type Quad, type Room, type Vec3 } from '@/cube/entities/world';
import { panel } from '@/cube/features/happenings';

import { type Being, from } from '../../acts';
import { bodyPlacing, MOUTH_CORNER } from '../../figure';
import { floodAt, FLOODS, type Stretch } from '../../night';
import { AIR_PAINT } from './paint';

/** A bubble: when it was let go and where, and how big it was. */
type Bubble = Stamped & Record<'size' | 'sways', number> & { begins: Vec3 };

/** How fast one rises, in room sides a second, and how much of its size it gets on its way up a room. */
const RISES = 0.062;
const GROWS = 1.7;

const shapes = rollWith(
  roll.over(
    roll.key({ bubble: roll.int }),
    roll.struct({
      after: roll.uniform(0, 1),
      size: roll.uniform(0.0021, 0.0052),
      sways: roll.uniform(0, 2 * Math.PI),
    }),
  ),
  (path) => pathHash('0')(`cube/creatures/fish-in-shoes/bubble/${path}`),
);

/** Seconds from one breath it lets out under water to the next, and how many bubbles that is. */
export const BREATHES = 3.7;
const IN_BREATH = 4;
/** How many come out of its shoes a second, while the water does. */
const OUT_OF_SHOES = 3;

/** Every bubble of a flood, `beingAt` telling how the fish is at a second of the night. */
function bubblesOf(
  flooded: Extract<Stretch, { does: 'flood' }>,
  beingAt: (second: number) => Being,
): readonly Bubble[] {
  const { from: begins, to, spot } = flooded;
  const lasts = to - begins;
  const { swims, back, runs } = FLOODS;
  const made: Bubble[] = [];
  const add = (into: number, where: Vec3): void => {
    const { size, sways } = shapes.at({ bubble: made.length });
    made.push({ at: begins + into, begins: where, size, sways });
  };
  for (let t = swims - 6; t < lasts - back + 4; t += BREATHES) {
    for (let nth = 0; nth < IN_BREATH; nth += 1) {
      const { after } = shapes.at({ bubble: made.length });
      const into = t + 0.16 * nth + 0.1 * after;
      const { stands, holds: stance, wags: phase } = beingAt(begins + into);
      add(into, bodyPlacing(stands, stance, phase)(MOUTH_CORNER));
    }
  }
  for (let t = runs + 6; t < runs + 22; t += 1 / OUT_OF_SHOES) {
    const { after } = shapes.at({ bubble: made.length });
    const isFront = after < 0.5;
    add(
      t + 0.2 * after,
      from(spot.at, [60 + 60 * after, 66, isFront ? -27 : 27]),
    );
  }
  return made;
}

const known = new WeakMap<Stretch, readonly Bubble[]>();

/** How many sides one has. */
const BUBBLE_SIDES = 6;

/** A ball, near enough, `radius` round `middle`. */
function ball(room: Room, middle: Vec3, radius: number): Quad[] {
  const ring = (high: number, wide: number): Vec3[] =>
    Array.from({ length: BUBBLE_SIDES }, (_, nth) => {
      const angle = (nth / BUBBLE_SIDES) * 2 * Math.PI;
      return plus(middle, [
        wide * radius * Math.cos(angle),
        high * radius,
        wide * radius * Math.sin(angle),
      ]);
    });
  const [top, upper, lower, foot] = [
    plus(middle, [0, radius, 0]),
    ring(0.45, 0.89),
    ring(-0.45, 0.89),
    plus(middle, [0, -radius, 0]),
  ];
  return upper.flatMap((a, nth) => {
    const [b, c, d] = [
      upper[(nth + 1) % BUBBLE_SIDES],
      lower[(nth + 1) % BUBBLE_SIDES],
      lower[nth],
    ];
    return b === undefined || c === undefined || d === undefined
      ? []
      : [
          panel(room, [top, b, a, a], AIR_PAINT),
          panel(room, [a, b, c, d], AIR_PAINT),
          panel(room, [foot, d, c, c], AIR_PAINT),
        ];
  });
}

/** The air it lets out under water, on its way up at second `now` of its night. */
export function bubbling(
  room: Room,
  stretch: Stretch,
  beingAt: (second: number) => Being,
  now: number,
): Quad[] {
  if (stretch.does !== 'flood') return [];
  const { from: begins, to } = stretch;
  const { level } = floodAt(now - begins, to - begins);
  const bubbles = keptIn(known, stretch, () => bubblesOf(stretch, beingAt));
  return bubbles.flatMap(({ at, begins: where, size, sways }) => {
    const s = now - at;
    const up = where[1] + RISES * s;
    if (s < 0 || up > level - size) return [];
    const big = size * Math.min(1, 6 * s) * (1 + ((GROWS - 1) * s) / 6);
    const sway = 0.005 * Math.sin(5 * s + sways) * Math.min(1, s);
    return ball(
      room,
      [where[0] + sway, up, where[2] + sway * Math.cos(sways)],
      big,
    );
  });
}
