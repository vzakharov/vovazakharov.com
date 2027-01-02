import { lerp } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

/**
 * An arm: swung forward from hanging and spread out from the body, radians,
 * its forearm bent a further `elbow` forward; or held straight out at a point
 * of the room's frame, or `raised` a share of the way to it from hanging.
 */
export type Arm =
  | { armSwing: number; splayed: number; elbow?: number }
  | { toward: Vec3; raised?: number };

export const ARM_DOWN = { armSwing: 0, splayed: 0.06 } as const satisfies Arm;

/** An arm `share` of the way from one hold to another; one that points is raised to it from hanging. */
export const mixed = (from: Arm, to: Arm, share: number): Arm =>
  'toward' in from || 'toward' in to
    ? { ...to, ...('toward' in to && { raised: share }) }
    : {
        armSwing: lerp(from.armSwing, to.armSwing, share),
        splayed: lerp(from.splayed, to.splayed, share),
        elbow: lerp(from.elbow ?? 0, to.elbow ?? 0, share),
      };
