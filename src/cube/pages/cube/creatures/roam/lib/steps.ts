import { clamp01, lerp, smooth } from '@/scene/shared/lib/ease';

import type { Vec3 } from '@/cube/entities/world';

/** How far two steps go, and how high they pick the feet up, in whatever the feet are told in. */
type Stepping = { twoSteps: number; lifts: number };

/** Where the feet of whoever walks so are from under it, the right one first, `gone` into a way, `way` radians to the right of where it looks, at `pace` of its walk: one stands while the other is put forward. */
export const steppingBy =
  ({ twoSteps, lifts }: Stepping) =>
  (gone: number, way: number, pace: number): readonly [Vec3, Vec3] => {
    const reach = (twoSteps / 2) * Math.min(1, 2.5 * pace);
    const foot = (phase: number): Vec3 => {
      const into = phase - Math.floor(phase);
      const swing = clamp01(2 * into - 1);
      const along =
        into < 0.5 ? 0.5 - 2 * into : lerp(-0.5, 0.5, smooth(swing));
      const up = Math.sin(Math.PI * swing) * lifts * Math.min(1, 4 * pace);
      return [reach * along * Math.cos(way), up, reach * along * Math.sin(way)];
    };
    const phase = gone / twoSteps;
    return [foot(phase), foot(phase + 0.5)];
  };
