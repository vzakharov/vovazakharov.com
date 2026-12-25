import { pick } from '@/kernel/shared/lib/collections';

import type { ThingAt } from '@/cube/entities/world';

import { gazeAt } from './arm';
import { NO_CUES } from './cue';
import { isSpread } from './found';
import type { Acting, Player } from './player';
import { putFurther, setOut } from './putting';
import type { Input } from './step';

type Pinning = Acting<'pinning'>;

/** The `player` taking the sheet it holds open to where it is to hang, `on` a wall. */
export const pinTo = (player: Player, on: ThingAt): Pinning => {
  const { pose, found } = player;
  const { centred: to } = on;
  return {
    ...player,
    act: {
      act: 'pinning',
      ...setOut(pose, to, gazeAt(pose, to), isSpread(found)),
      ...pick(on, 'faceward'),
    },
    cues: NO_CUES,
  };
};

/**
 * A body pinning up its sheet, `dt` seconds on, as `putFurther` has it: the
 * sheet stays on the wall once the world has it there, and comes back in the
 * hands where it will not.
 */
export function pinning(player: Pinning, { told }: Input, dt: number): Player {
  const { pose, act, found } = player;
  if (found === null) return { ...player, act: null, cues: NO_CUES };
  const further = putFurther(pose, act, told, isSpread(found), dt);
  const isLeft = further.act === null && act.isDone;
  return {
    ...player,
    ...further,
    found: isLeft ? null : found,
    cues: NO_CUES,
  };
}
