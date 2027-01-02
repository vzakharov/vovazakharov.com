import type { Pose } from '@/cube/entities/world';
import { plantedWalls } from '@/cube/features/player';
import type { Reach } from '@/cube/features/sound';

import { centreOf, type StandingMachine } from '../../../../machines';
import { reachOf } from '../../../../others';

/** Where a machine's glass is for an ear at `ear`, and what stands between the two. */
export const machineReach = (
  { built: { room, glass } }: StandingMachine,
  ear: Pose,
): Reach => reachOf(plantedWalls, ear, { room, at: centreOf(glass) });
