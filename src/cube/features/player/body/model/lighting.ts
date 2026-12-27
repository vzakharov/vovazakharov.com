import { pick } from '@/kernel/shared/lib/collections';

import { forward, minus, times, type Vec3 } from '@/cube/entities/world';

import { bearing, footAt, gazeAt, gazeBetween } from './arm';
import { NO_CUES } from './cue';
import { flicked } from './match';
import type { Acting, Player } from './player';
import { putFurther, setOut } from './putting';
import type { Input } from './step';

type Lighting = Acting<'lighting'>;

/**
 * The share of the way down to the flame that the eyes follow it: it is held
 * out before them, and the face over it stays in sight.
 */
const DIPS = 0.1;

/** How far short of the mannequin the flame is held, in room sides. */
const SHORT = 0.008;

/**
 * The `player` putting its match to the mannequin a hand held out to it meets
 * at `chest`, once the match is lit.
 */
export function putTo(player: Player, chest: Vec3): Lighting {
  const { pose, match } = player;
  const way = forward(bearing(pose, footAt(chest)).yaw);
  const to = minus(chest, times(way, SHORT));
  const flame = gazeAt(pose, to);
  const aim = { ...gazeBetween(pose, flame, DIPS), ...pick(flame, 'yaw') };
  return {
    ...player,
    act: {
      act: 'lighting',
      ...setOut(pose, to, aim, match?.state === 'lit'),
    },
    cues: NO_CUES,
  };
}

/**
 * A body lighting a mannequin, `dt` seconds on, as `putFurther` has it: its
 * match is struck if it was not lit, put to the mannequin and taken back, to be
 * thrown away once the mannequin has caught. One that goes out on the way, or
 * never lights, is taken back at once.
 */
export function lighting(
  player: Lighting,
  { told }: Input,
  dt: number,
): Player {
  const { pose, act, match } = player;
  if (match === null || match.state === 'out') {
    return { ...player, act: null, cues: NO_CUES };
  }
  const further = putFurther(pose, act, told, match.state === 'lit', dt);
  const isLit = further.act === null && act.isDone;
  return {
    ...player,
    ...further,
    match: isLit ? flicked(match) : match,
    cues: NO_CUES,
  };
}
