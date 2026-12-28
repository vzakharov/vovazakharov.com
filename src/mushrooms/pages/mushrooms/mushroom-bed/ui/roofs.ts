import type * as Phaser from 'phaser';

import type { Roof } from '@/mushrooms/entities/landscape';
import { drawnMushrooms } from '@/mushrooms/entities/mushroom';

/** The roofs the rain lands on: each mushroom's cap that takes a tap. */
export function capsOf(scene: Phaser.Scene): Roof[] {
  return drawnMushrooms(scene).map(({ object, area }) => ({
    object,
    top: area.cap,
  }));
}
