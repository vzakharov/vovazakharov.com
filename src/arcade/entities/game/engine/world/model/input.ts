import { PAD } from '@/arcade/shared/pad';

import { AT, whole, type World } from './world';

/** Every way a stick can be held, still first. */
export const STICKS = [
  0,
  PAD.right,
  PAD.right | PAD.down,
  PAD.down,
  PAD.left | PAD.down,
  PAD.left,
  PAD.left | PAD.up,
  PAD.up,
  PAD.right | PAD.up,
] as const;

/** Which way the stick is held in this tick, `-1`, 0 or 1 east and down. */
export function stickOf(world: World): readonly [number, number] {
  const input = whole(world, AT.input);
  return [
    Number((input & PAD.right) !== 0) - Number((input & PAD.left) !== 0),
    Number((input & PAD.down) !== 0) - Number((input & PAD.up) !== 0),
  ];
}

export const isPressed = (world: World): boolean =>
  (whole(world, AT.input) & PAD.button) !== 0;
