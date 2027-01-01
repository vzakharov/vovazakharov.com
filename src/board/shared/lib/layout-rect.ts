import type { Rect } from './camera.ts';

/** Where `node` is laid out on the board, before its tilt and the camera's transform. */
export const layoutRect = (node: HTMLElement): Rect => ({
  x: node.offsetLeft,
  y: node.offsetTop,
  width: node.offsetWidth,
  height: node.offsetHeight,
});
