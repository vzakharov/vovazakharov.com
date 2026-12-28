import { PAD } from '@/arcade/entities/game';

/** The share of its way a stick goes before it counts as pushed. */
const LEANT = 0.45;

/** The way a stick pushed `x` across and `y` down, each from -1 to 1, is held. */
export const pushedTo = (x: number, y: number): number =>
  (x < -LEANT ? PAD.left : 0) |
  (x > LEANT ? PAD.right : 0) |
  (y < -LEANT ? PAD.up : 0) |
  (y > LEANT ? PAD.down : 0);

/** A gamepad, as far as a machine reads one. */
export type Gamepadded = {
  axes: readonly number[];
  buttons: ReadonlyArray<{ pressed: boolean }>;
};

/** What each button of the standard layout holds: its four on the right, and its cross. */
const BUTTONS: Readonly<Record<number, number>> = {
  0: PAD.button,
  1: PAD.button,
  2: PAD.button,
  3: PAD.button,
  12: PAD.up,
  13: PAD.down,
  14: PAD.left,
  15: PAD.right,
};

/** What a gamepad of the standard layout holds, its left stick included. */
export function padOf({ axes: [x = 0, y = 0], buttons }: Gamepadded): number {
  let bits = pushedTo(x, y);
  for (const [at, { pressed }] of buttons.entries()) {
    if (pressed) bits |= BUTTONS[at] ?? 0;
  }
  return bits;
}

/** The gamepads there are, none in a browser that knows of none. */
const gamepads = (): ReadonlyArray<Gamepadded | null> =>
  'getGamepads' in navigator ? navigator.getGamepads() : [];

/** What all the gamepads there are hold now. */
export function heldByGamepads(): number {
  let bits = 0;
  for (const pad of gamepads()) bits |= pad === null ? 0 : padOf(pad);
  return bits;
}
