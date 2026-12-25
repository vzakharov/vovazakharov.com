import { clamp, lerp } from '@/scene/shared/lib/ease';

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
import type { Controls } from '@/cube/features/player';

/** Where on the panel the stick and the button are: from its left end, and from its near edge. */
const STICK_AT = [0.27, 0.5] as const;
const BUTTON_AT = [0.72, 0.68] as const;

/** How far over the panel the stick's ball is, how thick the rod and the ball are, and how far it tips. */
const STICK = {
  tall: 0.075 * METRE,
  rod: 0.012 * METRE,
  ball: 0.036 * METRE,
  tips: 0.042 * METRE,
};

/** How wide the button is, and how high it stands up and held down. */
const BUTTON = { wide: 0.045 * METRE, up: 0.016 * METRE, down: 0.004 * METRE };

const CHROME = 0xc0_c4_c8;
const RED = 0xe0_24_1c;
const YELLOW = 0xf0_b8_18;

/** Seconds a stick takes to tip all the way, and a button to go down. */
const GIVES = 0.05;

/** How far over a button up a finger waits. */
const WAITS = 0.025 * METRE;

/** How a stick and a button are held. */
export type Leant = {
  /** How far the stick is tipped to the right, and away from who holds it, -1 to 1. */
  tipped: readonly [right: number, away: number];
  /** How far down the button is, 0 to 1. */
  buttonDown: number;
};

export const UPRIGHT: Leant = { tipped: [0, 0], buttonDown: 0 };

/** `was`, `seconds` on, with `PAD`'s bits in `held` held. */
export function leantOn(
  { tipped: [right, away], buttonDown }: Leant,
  held: number,
  seconds: number,
): Leant {
  const isHeld = (bit: number): number => Number((held & bit) !== 0);
  const gone = seconds / GIVES;
  const towards = (from: number, to: number): number =>
    from + clamp(to - from, -gone, gone);
  return {
    tipped: [
      towards(right, isHeld(PAD.right) - isHeld(PAD.left)),
      towards(away, isHeld(PAD.up) - isHeld(PAD.down)),
    ],
    buttonDown: towards(buttonDown, isHeld(PAD.button)),
  };
}

/** Where the stick and the button on `panel` are, `leant` so. */
function placed({ corners, normal }: Facet, { tipped, buttonDown }: Leant) {
  const [left, right, , leftFar] = corners;
  const across = minus(right, left);
  const away = minus(leftFar, left);
  const [x, y] = [unit3(across), unit3(away)];
  const at = ([along, on]: readonly [number, number]): Vec3 =>
    plus(plus(left, scaled(across, along)), scaled(away, on));
  const tip = plus(
    scaled(x, tipped[0] * STICK.tips),
    scaled(y, tipped[1] * STICK.tips),
  );
  const foot = at(STICK_AT);
  const top = plus(plus(foot, scaled(normal, STICK.tall)), tip);
  const stands = lerp(BUTTON.up, BUTTON.down, buttonDown);
  return { x, y, foot, top, button: at(BUTTON_AT), stands };
}

/** What hands have to touch on `panel`, its stick and button `leant` so. */
export function touchedOn(panel: Facet, leant: Leant): Controls {
  const { normal } = panel;
  const { top, button, stands } = placed(panel, leant);
  return {
    ball: top,
    fingertip: plus(
      button,
      scaled(normal, stands + (1 - leant.buttonDown) * WAITS),
    ),
    faces: normal,
  };
}

/** The stick and the button on `panel`, `leant` so. */
export function controlsOf(panel: Facet, leant: Leant): Quad[] {
  const { normal, room } = panel;
  const { x, y, foot, top, button, stands } = placed(panel, leant);
  /** A box `wide` across, its foot's middle at `from`, going along `along`. */
  const post = (from: Vec3, along: Vec3, wide: number, paint: number) =>
    box(
      minus(from, scaled(plus(x, y), wide / 2)),
      [scaled(x, wide), scaled(y, wide), along],
      room,
      'plastic',
      paint,
    );
  return [
    ...post(foot, minus(top, foot), STICK.rod, CHROME),
    ...post(
      minus(top, scaled(normal, STICK.ball / 2)),
      scaled(normal, STICK.ball),
      STICK.ball,
      RED,
    ),
    ...post(button, scaled(normal, stands), BUTTON.wide, YELLOW),
  ];
}
