import type { Sized } from '@/kernel/shared/typings';

import type { Drawing } from '@/cube/shared/backend-protocol';

import { drawInk, type Inking } from './ink';
import { drawSheet, type Papering } from './sheet-paper';

/** Covers a canvas of `sized` pixels with the sheet of key `sheet`, and `drawing` on it. */
export function drawInkedSheet(
  context: Papering & Inking,
  sized: Sized,
  sheet: string,
  drawing: Drawing,
): void {
  drawSheet(context, sized, sheet);
  drawInk(context, drawing, sized);
}
