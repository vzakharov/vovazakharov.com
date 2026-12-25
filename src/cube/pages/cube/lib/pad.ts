import { PAD } from '@/arcade/entities/game';

/** What each key holds, by position, so any layout plays. */
export const PAD_KEYS: Readonly<Record<string, number>> = {
  ArrowLeft: PAD.left,
  ArrowRight: PAD.right,
  ArrowUp: PAD.up,
  ArrowDown: PAD.down,
  KeyA: PAD.left,
  KeyD: PAD.right,
  KeyW: PAD.up,
  KeyS: PAD.down,
  Space: PAD.button,
};

/** What the keys at `codes`, all held, hold. */
export function heldOf(codes: Iterable<string>): number {
  let bits = 0;
  for (const code of codes) bits |= PAD_KEYS[code] ?? 0;
  return bits;
}

/** The share of its way a stick goes before it counts as pushed. */
const PUSHED = 0.45;

/** The way a stick pushed `x` across and `y` down, each from -1 to 1, is held. */
export const pushedTo = (x: number, y: number): number =>
  (x < -PUSHED ? PAD.left : 0) |
  (x > PUSHED ? PAD.right : 0) |
  (y < -PUSHED ? PAD.up : 0) |
  (y > PUSHED ? PAD.down : 0);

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
