import type { Ranged } from '@/kernel/shared/typings';

import { clamp01 } from '@/scene/shared/lib/ease';

import type { Quad, Setting } from '@/cube/entities/world';
import { begunBy } from '@/cube/features/creatures';

import type { Cried } from '../../../scene';
import { HER_PIXEL, standing, tickLeft } from '../../figure';
import {
  FOOT_DOWN,
  FOOT_HIGH,
  type Held,
  heldIn,
  type Stance,
  type Step,
  treadAt,
} from '../../gait';
import {
  atKick,
  KICK_LANDS,
  KICK_REACH,
  KICK_TAKES,
  kickHeard,
  kicking,
  type Wait,
  waiting,
} from '../../temper';
import type { Keeper } from './fronts';
import type { Aim, WithAwaited } from './stops';

/** What she does for a while, and what is heard of it, each by its second of the night. */
export type Stretch = Ranged & { cries: readonly Cried[] } & (
    | { does: 'walk'; steps: readonly Step[]; kicksDoor: boolean }
    | ({ does: 'wait'; stands: Stance; wait: Wait } & WithAwaited)
    | { does: 'kick'; stands: Stance; hitsAt: number; tick: readonly Quad[] }
  );

/** What a thing answers a kick with, where that is no dull thud. */
const ANSWERS: ReadonlyMap<Keeper, Cried[0]> = new Map<Keeper, Cried[0]>([
  ['stalls', 'clang'],
  ['filing-cabinet', 'clang'],
  ['server-rack', 'clang'],
  ['locker', 'clang'],
  ['vending-machine', 'clang'],
  ['copier', 'clang'],
  ['radiator', 'clang'],
  ['payphone', 'clang'],
  ['tank', 'clang'],
  ['barrel', 'clang'],
  ['vent', 'clang'],
  ['water-cooler', 'clang'],
  ['arcade-cabinet', 'knock'],
  ['cocktail-cabinet', 'knock'],
  ['desk', 'knock'],
  ['lab-bench', 'knock'],
  ['wardrobe', 'knock'],
  ['bookshelf', 'knock'],
  ['bench', 'knock'],
  ['crate', 'knock'],
  ['staircase', 'knock'],
]);

/** How loud a step is, a foot turned on the spot, and the kick that opens her a door. */
const STEP_LOUD = 0.34;
const SQUEAK_LOUD = 0.3;
const DOOR_LOUD = 0.85;

/** A foot squeaks where it is turned by more than so much. */
const SQUEAKS = 1.9;

/** A way walked step by step, the last of them through a door where `kicksDoor`. */
export function walkOver(
  { from, to }: Ranged,
  steps: readonly Step[],
  kicksDoor: boolean,
): Stretch {
  const each = (to - from) / steps.length;
  const cries = steps.flatMap(({ by }, nth): Cried[] => {
    const at = from + nth * each;
    const isKick = kicksDoor && nth === steps.length - 1;
    return [
      ...(Math.abs(by) > SQUEAKS
        ? [['squeak', at + 0.25 * each, SQUEAK_LOUD] as const]
        : []),
      ...(isKick ? [['thud', at + 0.52 * each, DOOR_LOUD] as const] : []),
      ['slap', at + FOOT_DOWN * each, STEP_LOUD],
    ];
  });
  return { does: 'walk', from, to, steps, kicksDoor, cries };
}

/** How far off what she kicked her tick stands, in room sides, clear of depth fighting. */
const TICK_OFF = 0.002;

/** The foot she kicks with, flat against what she kicks, and what that leaves there. */
function ticked(room: Setting['room'], { front, hitsAt }: Aim): Quad[] {
  const pose = atKick(hitsAt);
  return tickLeft({ room, place: standing(front.stands) }, pose, {
    foot: 'right',
    wallOff: (KICK_REACH - TICK_OFF) / HER_PIXEL,
  });
}

/** A kick, begun at second `from`. */
export function kickOf(aim: Aim, from: number, room: Setting['room']): Stretch {
  const { front, hitsAt } = aim;
  const { keeper, stands } = front;
  const answers = ANSWERS.get(keeper) ?? 'thud';
  return {
    does: 'kick',
    from,
    to: from + KICK_TAKES,
    stands,
    hitsAt,
    tick: ticked(room, aim),
    cries: [
      ...kickHeard(from, [answers, 0.9]),
      // Somebody rings off.
      ...(keeper === 'payphone'
        ? [['ring', from + KICK_LANDS + 0.5, 0.5] as const]
        : []),
    ],
  };
}

/** How she holds herself, and where, at second `t` of a night. */
export function heldAt(stretches: readonly Stretch[], t: number): Held {
  const now = begunBy(stretches, t);
  switch (now.does) {
    case 'walk': {
      const { from, to, steps, kicksDoor } = now;
      const share = clamp01((t - from) / (to - from)) * steps.length;
      const nth = Math.min(steps.length - 1, Math.floor(share));
      const step = steps[nth];
      if (step === undefined) throw new Error('A way of no steps');
      const isKick = kicksDoor && nth === steps.length - 1;
      return treadAt(
        step,
        share - nth,
        isKick ? FOOT_HIGH.kick : FOOT_HIGH.step,
      );
    }
    case 'wait': {
      return { ...heldIn(now.stands), pose: waiting(now.wait, t) };
    }
    case 'kick': {
      const pose = kicking(t - now.from, now.hitsAt);
      return { ...heldIn(now.stands), pose };
    }
    default: {
      throw new TypeError(`Not a doing: ${String(now satisfies never)}`);
    }
  }
}

/** The ticks she has left by second `t`. */
export const ticksBy = (stretches: readonly Stretch[], t: number): Quad[] =>
  stretches.flatMap((stretch) =>
    stretch.does === 'kick' && t >= stretch.from + KICK_LANDS
      ? stretch.tick
      : [],
  );
