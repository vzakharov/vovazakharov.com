import type { Saying } from '@/kernel/shared/typings';

import type { Scaling } from '@/scene/shared/lib/plane';

import type { Badged } from '@/cube/shared/backend-protocol';
import {
  armsHand,
  cross,
  type Facet,
  facet,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  unit,
  type Vec3,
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
 * A badge as an office has it, in body heights: a clip gripping the left
 * breast `up` the trunk and to the body's `left`, and a card hanging `off` the
 * chest from it by a strap. Each part is `wide`, `long` and `thick`.
 */
const CLIPPED = {
  up: 0.27,
  left: 0.075,
  off: 0.006,
  clip: { wide: 0.016, long: 0.012, thick: 0.011 },
  strap: { wide: 0.009, long: 0.014, thick: 0.0015 },
  card: { wide: 0.058, thick: 0.002 },
} as const;

/** How many times as wide as tall a badge's card is: an ID card's 86 mm by 54. */
export const BADGE_SHAPE = 1.6;

const CLIP = 0x7c_80_85;
const STRAP = 0x9a_a4_ab;

/**
 * What a card is all over, from where nobody can read it: the mean of its
 * face, so that nobody sees the letters go.
 */
const CARD = 0xab_b5_b9;

/** How far off its card the lettered face is, in body heights: clear of it for the depth, and too near to be seen so. */
const CLEAR = 0.0006;

/** What a badge says, and the face it says it on, in its room's frame. */
export type Badge = Saying & { face: Facet };

/** The way up a card hangs on a chest facing `out`: plumb where the chest leans over it, and flat along the `spine` where it would sink in. */
const hanging = ({ spine, side }: Joints, out: Vec3): Vec3 =>
  out[1] < 0 ? unit(minus([0, 1, 0], times(side, side[1]))) : spine;

/** The clip, strap and blank card of a badge on the chest of `joints`, and the card's face. */
function clipped(room: Room, joints: Joints) {
  const { hips, spine, side, stature: tall } = joints;
  const { up: high, left, off, clip, strap, card } = CLIPPED;
  const out = cross(spine, side);
  const chest = plus(
    plus(hips, times(spine, high * tall)),
    plus(times(side, -left * tall), times(out, (TRUNK.deep / 2) * tall)),
  );
  const grip = plus(chest, times(out, (clip.thick / 2) * tall));
  const up = hanging(joints, out);
  const ahead = cross(up, side);
  const pin = plus(chest, times(out, off * tall));
  /** A point of the badge, `down` from the pin it hangs by and `forth` of it. */
  const at = (down: number, forth = 0): Vec3 =>
    plus(pin, plus(times(up, -down * tall), times(ahead, forth * tall)));
  const long = card.wide / BADGE_SHAPE;
  const foot = strap.long + long;
  const parts = [
    ...bar(
      room,
      [grip, plus(grip, times(spine, clip.long * tall))],
      [clip.wide * tall, clip.thick * tall],
      side,
      { stuff: 'metal', tint: CLIP },
    ),
    ...bar(
      room,
      [at(strap.long), at(-clip.long / 2)],
      [strap.wide * tall, strap.thick * tall],
      side,
      { stuff: 'plastic', tint: STRAP },
    ),
    ...bar(
      room,
      [at(foot), at(strap.long)],
      [card.wide * tall, card.thick * tall],
      side,
      { stuff: 'plastic', tint: CARD },
    ),
  ];
  // Read from in front, a line runs from the body's right to its left.
  const face = facet(
    plus(at(foot, card.thick / 2 + CLEAR), times(side, (card.wide / 2) * tall)),
    times(side, -card.wide * tall),
    times(up, long * tall),
    room,
  );
  return { parts, face };
}

/** A mannequin's body, its arms cut short for a player's own hands. */
const HANDED = { ...DUMMY, sleeves: 0.26 };

/** Both of a player's hands, thumbs ahead and palms to the thighs while the arms hang. */
const handsAt = ({ room, scale }: SomePlayer, { arms, side }: Joints): Quad[] =>
  (['left', 'right'] as const).flatMap((which, index) => {
    const { elbow, hand } = arms[index === 0 ? 0 : 1];
    const inward = which === 'left' ? side : times(side, -1);
    const along = unit(minus(hand, elbow));
    return armsHand(hand, along, inward, which, scale, room);
  });

/** How a body with a player in it holds itself. */
function stanceOf({ going }: SomePlayer, seconds: number): Stance {
  const stride = strideOf(going);
  return {
    ...stride,
    headTurn: 0.04 * Math.sin(seconds),
    bowed: stride.bowed + 0.01 * Math.sin(seconds * 2),
  };
}

const standing = (player: SomePlayer, seconds: number, dress = DUMMY) => {
  const { room, feet, yaw, scale } = player;
  const stance = stanceOf(player, seconds);
  return bodyOf(room, feet, yaw, GROWN * scale, stance, dress);
};

/**
 * `player` at `seconds` on the clock, a badge they wear with the blank card it
 * has from afar: a mannequin's body with the hands a player sees as their own,
 * or, `fromAfar`, with a mannequin's stumps.
 */
export function playerAt(
  player: SomePlayer,
  seconds: number,
  fromAfar = false,
): Quad[] {
  const { legs, trunk, arms, skull, joints } = standing(
    player,
    seconds,
    fromAfar ? DUMMY : HANDED,
  );
  const hands = fromAfar ? [] : handsAt(player, joints);
  const quads = [...legs, ...trunk, ...arms, ...hands, ...skull];
  return player.badge === undefined
    ? quads
    : [...quads, ...clipped(player.room, joints).parts];
}

/** The badge `player` wears at `seconds` on the clock, to be lettered over its card; null for none. */
export function badgeOf(player: SomePlayer, seconds: number): Badge | null {
  const { badge: says, room } = player;
  if (says === undefined) return null;
  const { face } = clipped(room, standing(player, seconds).joints);
  return { says, face };
}
