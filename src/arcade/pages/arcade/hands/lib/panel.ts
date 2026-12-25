import { PAD } from '@/arcade/entities/game';

const KEYS: Readonly<Record<string, number>> = {
  ArrowLeft: PAD.left,
  KeyA: PAD.left,
  ArrowRight: PAD.right,
  KeyD: PAD.right,
  ArrowUp: PAD.up,
  KeyW: PAD.up,
  ArrowDown: PAD.down,
  KeyS: PAD.down,
  Space: PAD.button,
  Enter: PAD.button,
  KeyX: PAD.button,
  KeyZ: PAD.button,
};

/** What the key `code` holds down on the panel; undefined for a key that is none of its. */
export const keyed = (code: string): number | undefined => KEYS[code];

/** How far from its middle, as a share of its size, the stick has to be pushed. */
const SLACK = 0.13;

/** How much of a push has to go one way for the stick to lean that way as well. */
const SLANT = 0.42;

/** The bits of a stick pushed `x` across and `y` down, eight ways and still. */
export function pushed(x: number, y: number): number {
  if (Math.hypot(x, y) < SLACK) return 0;
  const isAcross = Math.abs(x) > Math.abs(y) * SLANT;
  const isDown = Math.abs(y) > Math.abs(x) * SLANT;
  return (
    (isAcross ? (x < 0 ? PAD.left : PAD.right) : 0) |
    (isDown ? (y < 0 ? PAD.up : PAD.down) : 0)
  );
}

/** Which way `held` leans the stick: -1, 0 or 1 across, and down. */
export const leaning = (held: number): readonly [number, number] => [
  Number((held & PAD.right) !== 0) - Number((held & PAD.left) !== 0),
  Number((held & PAD.down) !== 0) - Number((held & PAD.up) !== 0),
];
