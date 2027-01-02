import type { Sides } from '@/cube/shared/lib/sides';
import { type Setting, squareWalls } from '@/cube/entities/world';

import type { PortalsNear } from './staging';

/** A search for portals that found none near any room. */
export const NONE_NEAR: PortalsNear = () => null;

/** A room with a wall, a doorway and a closed corner: every kind fits it. */
export const MIXED: Sides = [true, true, false, false];
export const SHUT: Sides = [true, true, true, true];
export const OPEN: Sides = [false, false, false, false];

export const settingOf = (
  grain: number,
  closed: Sides = MIXED,
  hole: Setting['hole'] = null,
): Setting => ({
  room: { n: 7, x: 3n, y: 5n },
  ...squareWalls(closed),
  doors: OPEN,
  hole,
  grain,
  plenty: 1,
  isRestroom: false,
  isByTrack: false,
  dress: 7,
});

/** A second since the epoch for an act under test to have begun at. */
export const BEGAN = 1_700_000_000;
