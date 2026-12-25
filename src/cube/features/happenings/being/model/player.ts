import type { Scaling } from '@/scene/shared/lib/plane';

import type { Badged } from '@/cube/shared/backend-protocol';
import {
  cross,
  type Facet,
  facet,
  plus,
  type Quad,
  type Room,
  times,
} from '@/cube/entities/world';

import {
  type Afoot,
  bodyOf,
  DUMMY,
  type Faced,
  GROWN,
  type Joints,
  type Stance,
  strideOf,
  TRUNK,
} from '../../figure';
import { bar } from '../../solid';

/** Another player's body as it is at an instant. */
export type SomePlayer = Faced & Scaling & Afoot & Badged;

/**
 * A badge pinned to the left breast: how far up the trunk and to the body's
 * left its middle is, and its sides, in body heights.
 */
const PINNED = { up: 0.245, left: 0.066, wide: 0.142, thick: 0.008 } as const;

/** How many times as wide as tall a badge is. */
export const BADGE_SHAPE = 2.5;

/**
 * What a badge is all over, from where nobody can read it: the mean of its
 * enamel, its edge and its letters, so that nobody sees the letters go.
 */
const BADGE_PLATE = 0x4c_4f_4e;

/** How far off its plate the lettered face is, in body heights: clear of it for the depth, and too near to be seen so. */
const CLEAR = 0.0006;

/** What a badge says, and the face it says it on, in its room's frame. */
export type Badge = { says: string; face: Facet };

/** The plate of a badge on the chest of `joints`, and its face. */
function pinned(room: Room, { hips, spine, side, stature: tall }: Joints) {
  const out = cross(spine, side);
  const chest = plus(
    plus(hips, times(spine, PINNED.up * tall)),
    plus(times(side, -PINNED.left * tall), times(out, (TRUNK.deep / 2) * tall)),
  );
  const wide = PINNED.wide * tall;
  const high = wide / BADGE_SHAPE;
  const thick = PINNED.thick * tall;
  const foot = plus(chest, times(spine, -high / 2));
  const middle = plus(foot, times(out, thick / 2));
  const plate = bar(
    room,
    [middle, plus(middle, times(spine, high))],
    [wide, thick],
    side,
    { stuff: 'plastic', tint: BADGE_PLATE },
  );
  // Read from in front, a line runs from the body's right to its left.
  const face = facet(
    plus(plus(foot, times(out, thick + CLEAR * tall)), times(side, wide / 2)),
    times(side, -wide),
    times(spine, high),
    room,
  );
  return { plate, face };
}

/** How a body with a player in it holds itself. */
function stanceOf({ going }: SomePlayer, seconds: number): Stance {
  const stride = strideOf(going);
  return {
    ...stride,
    headTurn: 0.04 * Math.sin(seconds),
    bowed: stride.bowed + 0.01 * Math.sin(seconds * 2),
  };
}

const standing = (player: SomePlayer, seconds: number) => {
  const { room, feet, yaw, scale } = player;
  const stance = stanceOf(player, seconds);
  return bodyOf(room, feet, yaw, GROWN * scale, stance, DUMMY);
};

/** `player` at `seconds` on the clock, a badge they wear as the blank plate it is from afar. */
export function playerAt(player: SomePlayer, seconds: number): Quad[] {
  const { legs, trunk, arms, skull, joints } = standing(player, seconds);
  const quads = [...legs, ...trunk, ...arms, ...skull];
  return player.badge === undefined
    ? quads
    : [...quads, ...pinned(player.room, joints).plate];
}

/** The badge `player` wears at `seconds` on the clock, to be lettered over its plate; null for none. */
export function badgeOf(player: SomePlayer, seconds: number): Badge | null {
  const { badge: says, room } = player;
  if (says === undefined) return null;
  const { face } = pinned(room, standing(player, seconds).joints);
  return { says, face };
}
