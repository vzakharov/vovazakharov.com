import { lerp } from '@/scene/shared/lib/ease';

import { pathHash, roll, rollWith } from '@/dice/shared/roll';

import {
  plus,
  type Quad,
  type Room,
  UP,
  type Vec3,
} from '@/cube/entities/world';

import { about, block, turned } from '../lib/solid';

/** Steam is paper too: three greys, a puff the paler the higher it is. */
const GREYS = [0x9c_a4_a8, 0xbc_c4_c6, 0xd8_de_de] as const;
/** How many times a second a puff takes another pose. */
const POSES_A_SECOND = 6;
const PUFFS = 64;

const rolled = rollWith(
  roll.over(
    roll.key({ nth: roll.int }),
    roll.struct({
      across: roll.uniform(-1, 1),
      along: roll.uniform(-1, 1),
      size: roll.uniform(0.7, 1.3),
      turn: roll.uniform(0, 2 * Math.PI),
    }),
  ),
  (path) => pathHash('0')(`cube/happenings/steam/${path}`),
);
const SHAPES = Array.from({ length: PUFFS }, (_, nth) => {
  const { across, along, size, turn } = rolled.at({ nth });
  return { across, along, size, turn };
});

/** How a puff goes: how high it rises, how far it drifts and how big it grows, in room sides. */
export type Puffing = { rises: number; drifts: number; swells: number };

/** `count` wisps in the air at once, each gone in `lasts` seconds and followed by another, their shapes counted on from `first`. */
type Wisping = { count: number; lasts: number; first?: number };

/**
 * A puff of steam from `at`, `share` of the way through its life: a folded
 * lump rising by steps, swelling and then going to nothing.
 */
export function puff(
  room: Room,
  at: Vec3,
  { rises, drifts, swells }: Puffing,
  index: number,
  share: number,
  lasts: number,
): Quad[] {
  const steps = lasts * POSES_A_SECOND;
  const life = Math.floor(share * steps) / steps;
  const shape = SHAPES[index % PUFFS];
  if (shape === undefined || life < 0 || life >= 1) return [];
  const swell =
    swells * shape.size * Math.sin(Math.PI * Math.min(1, life + 0.12));
  const turn = shape.turn + Math.floor(life * steps) * 0.5;
  const drift = drifts * lerp(0.4, 1, life);
  const centre = plus(at, [
    shape.across * drift,
    life * rises,
    shape.along * drift,
  ]);
  const tint = GREYS[Math.min(2, Math.floor(life * 3.4))] ?? GREYS[0];
  return [0, 1].flatMap((lump) => {
    const side = swell * (1 - 0.4 * lump);
    return block(
      room,
      plus(centre, [
        lump * 0.5 * swell * Math.cos(turn),
        lump * 0.3 * swell,
        lump * 0.5 * swell * Math.sin(turn),
      ]),
      [side, 0.72 * side, 0.84 * side],
      turned(about([1, 0, 0], 0.7 + lump), about(UP, turn + 0.8 * lump)),
      { stuff: 'paper', tint },
    );
  });
}

/** Steam rising from `at` for good, `seconds` on: one wisp after another. */
export const wisps = (
  room: Room,
  at: Vec3,
  puffing: Puffing,
  { count, lasts, first = 0 }: Wisping,
  seconds: number,
): Quad[] =>
  Array.from({ length: count }, (_, wisp) => {
    const turn = seconds / lasts + wisp / count;
    const life = Math.floor(turn);
    return puff(
      room,
      at,
      puffing,
      first + wisp + count * life,
      turn - life,
      lasts,
    );
  }).flat();
