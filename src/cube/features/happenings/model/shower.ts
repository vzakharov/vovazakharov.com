import { plus, type Setting, UP, type Vec3 } from '@/cube/entities/world';

import { inLane, onSide, shutSides, sideAt } from '../lib/side';
import { about, bar, block, type Made } from '../lib/solid';
import { playing } from './schedule';
import { type Act, NOTHING, type Run, shown } from './staging';

const METAL: Made = { stuff: 'metal' };
const SPRAY: Made = { stuff: 'glass', tint: 0xa8_d0_e4 };

/** How far out from its wall the water falls, in room sides. */
const OUT = 0.24;
const ROSE_UP = 0.42;
const JETS = 14;
/** How far apart along its jet a drop follows a drop, and how long each is. */
const DROPS = { apart: 0.11, long: 0.05 } as const;
/** Room sides a second. */
const FALLS = 1.1;

const raised = (foot: Vec3, height: number): Vec3 => plus(foot, [0, height, 0]);

/**
 * The foot of the shower's water, and of its pipe on the wall behind; null in
 * a room with no wall to hang it on.
 */
function standsAt(
  setting: Setting,
  chance: Run['chance'],
): Record<'water' | 'pipe', Vec3> | null {
  const side = sideAt(shutSides(setting), chance('side'));
  if (side === null) return null;
  const along = inLane(chance('u'));
  return {
    water: onSide(setting, side, along, 0, OUT),
    pipe: onSide(setting, side, along, 0, 0.012),
  };
}

/** A pipe up a wall, a rose at the end of its arm, and the water under it. */
export const shower: Act = ({ setting, age, chance }) => {
  const { room } = setting;
  const stands = standsAt(setting, chance);
  if (stands === null) return NOTHING;
  const { water, pipe } = stands;
  const rose = raised(water, ROSE_UP);
  const bend = raised(pipe, ROSE_UP + 0.02);
  const jets = Array.from({ length: JETS }, (_, jet) => {
    const angle = 2.4 * jet;
    const out = 0.05 * Math.sqrt((jet + 0.5) / JETS);
    const fallen = (FALLS * age + 0.37 * jet) % DROPS.apart;
    const [x, , z] = plus(water, [
      out * Math.cos(angle),
      0,
      out * Math.sin(angle),
    ]);
    const drops = Math.floor((ROSE_UP - DROPS.long) / DROPS.apart);
    return Array.from({ length: drops }, (__, drop) => {
      const head = ROSE_UP - fallen - drop * DROPS.apart;
      return bar(
        room,
        [
          [x, head - DROPS.long, z],
          [x, head, z],
        ],
        [0.004, 0.004],
        [1, 0, 0],
        SPRAY,
      );
    }).flat();
  }).flat();
  return shown([
    ...bar(room, [raised(pipe, 0.2), bend], [0.012, 0.012], [1, 0, 0], METAL),
    ...bar(room, [bend, raised(rose, 0.02)], [0.01, 0.01], UP, METAL),
    ...block(room, rose, [0.1, 0.012, 0.1], about(UP, Math.PI / 4), METAL),
    ...jets,
  ]);
};

/** A shower running: the foot of its water, and when it stops, in seconds since the epoch. */
export type Running = { foot: Vec3; until: number };

/** The shower running in `setting`'s room on floor `n` at `now`, if one is. */
export function showerIn(
  setting: Setting,
  n: number,
  now: number,
): Running | null {
  const plan = playing(setting, n, 'lingering', now);
  if (plan?.kind !== 'shower') return null;
  const stands = standsAt(setting, plan.chance);
  return stands === null
    ? null
    : { foot: stands.water, until: plan.sinceEpoch + plan.lastsFor };
}
