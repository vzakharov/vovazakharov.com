import { scaled, unit3 } from '@/gpu/shared/view';

import { PAD } from '@/arcade/entities/game';

import { METRE } from '@/cube/shared/lib/room-shape';
import {
  box,
  type Facet,
  minus,
  plus,
  type Quad,
  type Vec3,
} from '@/cube/entities/world';

/** Where along the panel the stick and the button are, from its left end. */
const STICK_AT = 0.27;
const BUTTON_AT = 0.74;

/** How far over the panel the stick's ball is, how thick the rod and the ball are, and how far it tips. */
const STICK = {
  tall: 0.075 * METRE,
  rod: 0.012 * METRE,
  ball: 0.036 * METRE,
  tips: 0.028 * METRE,
};

/** How wide the button is, and how high it stands up and held down. */
const BUTTON = { wide: 0.045 * METRE, up: 0.016 * METRE, down: 0.004 * METRE };

const CHROME = 0xc0_c4_c8;
const RED = 0xe0_24_1c;
const YELLOW = 0xf0_b8_18;

/** The stick and the button on `panel`, held as `PAD`'s bits in `held` say. */
export function controlsOf(
  { corners, normal, room }: Facet,
  held: number,
): Quad[] {
  const [left, right, , leftFar] = corners;
  const across = minus(right, left);
  const away = minus(leftFar, left);
  const [x, y] = [unit3(across), unit3(away)];
  const at = (share: number): Vec3 =>
    plus(plus(left, scaled(across, share)), scaled(away, 0.5));
  const isHeld = (bit: number): number => Number((held & bit) !== 0);
  const tip = plus(
    scaled(x, (isHeld(PAD.right) - isHeld(PAD.left)) * STICK.tips),
    scaled(y, (isHeld(PAD.up) - isHeld(PAD.down)) * STICK.tips),
  );
  const foot = at(STICK_AT);
  const top = plus(plus(foot, scaled(normal, STICK.tall)), tip);
  /** A box `wide` across, its foot's middle at `from`, going along `along`. */
  const post = (from: Vec3, along: Vec3, wide: number, paint: number) =>
    box(
      minus(from, scaled(plus(x, y), wide / 2)),
      [scaled(x, wide), scaled(y, wide), along],
      room,
      'plastic',
      paint,
    );
  const stands = isHeld(PAD.button) === 1 ? BUTTON.down : BUTTON.up;
  return [
    ...post(foot, minus(top, foot), STICK.rod, CHROME),
    ...post(
      minus(top, scaled(normal, STICK.ball / 2)),
      scaled(normal, STICK.ball),
      STICK.ball,
      RED,
    ),
    ...post(at(BUTTON_AT), scaled(normal, stands), BUTTON.wide, YELLOW),
  ];
}
