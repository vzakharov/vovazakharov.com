import type { InRoomOf, Quad, Vec3 } from '@/cube/entities/world';
import type { Climbed } from '@/cube/features/creatures';

import type { Cried, OnSheet } from '../../../scene';
import { figured, type Footing, type Part } from '../../figure';
import { type Wait, waitHeard, waiting } from '../../temper';
import {
  AWAITS,
  facingSheet,
  HAIR_FLIES,
  HEAD_GIVES,
  HEAVES,
  HOPS_ROUND,
  inward,
  LEFT_FOOT,
  offBy,
  ON_HER_FEET,
  outward,
  RIGHT_FOOT,
} from './gestures';
import { placesOf } from './places';

/** A climb of hers, off or onto which sheet, and where she stands facing it. */
export type Climb = OnSheet &
  InRoomOf &
  Climbed & { home: Footing; isBack: boolean };

/** The line of the drawing each part of her leaves the paper with. */
const LINES = {
  trousers: 'legs',
  'left-trainer': 'left-heel',
  'right-trainer': 'right-shoe',
  skull: 'skin',
  face: 'lips',
  hair: 'hair',
} as const satisfies Record<Part, string>;

/** What is heard of either way, by the second of the climb. */
const OUT: readonly Cried[] = [
  ['rustle', 1.5, 0.4],
  ['tut', 2.9, 0.35],
  ['rustle', 4, 0.45],
  ['slap', LEFT_FOOT.lands, 0.6],
  ['rustle', RIGHT_FOOT.leaves, 0.4],
  ['slap', RIGHT_FOOT.lands, 0.65],
  ...HEAVES.flatMap((at, nth): Cried[] => [
    ['huff', at + 0.05, 0.4 + 0.1 * nth],
    ['scrape', at + 0.25, 0.2],
  ]),
  ['pop', HEAD_GIVES, 0.9],
  ['slap', ON_HER_FEET - 0.1, 0.5],
  ['squeak', HOPS_ROUND.from, 0.4],
  ['slap', HOPS_ROUND.to, 0.7],
  ['huff', AWAITS.to - 0.2, 0.8],
  ['rustle', HAIR_FLIES.leaves, 0.6],
  ['rustle', HAIR_FLIES.lands, 0.5],
  ['tut', 22.1, 0.45],
];
const BACK: readonly Cried[] = [
  ['huff', 21.2, 0.6],
  ['rustle', HAIR_FLIES.lands, 0.6],
  ['rustle', HAIR_FLIES.leaves, 0.5],
  ['tut', 18, 0.45],
  ['squeak', HOPS_ROUND.to, 0.4],
  ['slap', HOPS_ROUND.from, 0.6],
  ['huff', ON_HER_FEET + 0.3, 0.5],
  ['pop', HEAD_GIVES, 0.7],
  ...[12.5, 12.08, 11.67, 11.25, 10.83, 10.42, 10].map(
    (at): Cried => ['slap', at, 0.35],
  ),
  ['rustle', RIGHT_FOOT.leaves, 0.45],
  ['rustle', 4, 0.45],
  ['slap', 2.6, 0.3],
  ['rustle', 1.5, 0.35],
];

/** The wait for her own hair. */
const forHair = (night: number): Wait => ({ ...AWAITS, night, waitNth: -1 });

/** What is out of the paper of her at an instant of the climb, what is heard of it by the second of the night, and where from. */
export function climbing({
  creature,
  night,
  room,
  spot,
  home,
  climbedFor: t,
  sinceDusk,
  isBack,
}: Climb): { quads: Quad[]; cries: Cried[]; source: Vec3 } {
  const mark = { ...home, yaw: home.yaw - Math.PI * (1 - facingSheet(t)) };
  const placeOf = placesOf({ spot, mark }, offBy(t));
  const isOut = (part: Part): boolean => {
    const leaves = creature.leaves[LINES[part]];
    if (leaves === undefined) throw new Error(`No line of ${part}`);
    return t >= leaves;
  };
  const isWaiting = !isBack && t >= AWAITS.from && t < AWAITS.to;
  const wait = forHair(night);
  let pose = isBack ? inward(t) : outward(t);
  if (isWaiting) pose = waiting(wait, t);
  const quads = figured(
    { room, placeOf: (part) => (isOut(part) ? placeOf(part) : null) },
    pose,
  );
  const cries = isBack
    ? BACK.map(
        ([cue, at, loudness]): Cried => [cue, sinceDusk + t - at, loudness],
      )
    : [...OUT, ...waitHeard(wait)];
  return {
    quads,
    cries,
    source: placeOf('trousers')([560, 1060, 0], [560, 1060, 0]),
  };
}
