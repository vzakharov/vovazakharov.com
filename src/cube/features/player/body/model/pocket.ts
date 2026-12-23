import type { Lying } from '@/cube/entities/world';

import { gazeAt, mixed } from './arm';
import { rise } from './ease';
import { type Acting, NO_CUES, type Player } from './player';
import type { Input } from './step';

type Pocketing = Acting<'pocketing'>;

/** Seconds the hand takes to reach the matchbox and close on it. */
const REACH_TIME = 0.5;
/** Seconds the box takes up before the eyes, and when it goes down again, and is gone. */
const UP_BY = 0.45;
const DOWN_FROM = 1.15;
const GONE_BY = 1.6;
/** Seconds an empty hand takes to come away. */
const COME_AWAY = 0.45;

/** Where the eyes rest on a box held before them, in radians under the horizon. */
const EYES_ELEVATION = -0.12;

/** The `player` reaching for `box`, in its room, from a standstill. */
export function reachForBox(player: Player, box: Lying): Pocketing {
  const { yaw, elevation } = player.pose;
  return {
    ...player,
    act: {
      act: 'pocketing',
      stage: 'reaching',
      actFor: 0,
      box,
      yaw,
      elevation,
      aim: gazeAt(player.pose, box.at),
    },
    cues: NO_CUES,
  };
}

/**
 * Where the hand of a body `pocketing` is: `out` of the way to the box from
 * hanging down, `shut` on it, and, once the box `isHeld`, `up` of the way from
 * where it lay to before the eyes and then `down` of the way out of sight.
 */
export function boxedOf({ stage, actFor: t }: Pocketing['act']) {
  const still = { out: 1, shut: 1, up: 0, down: 0, isHeld: false };
  if (stage === 'reaching') {
    return {
      ...still,
      out: rise(t, 0, REACH_TIME * 0.8),
      shut: rise(t, REACH_TIME * 0.6, REACH_TIME),
    };
  }
  if (stage === 'raising') {
    return {
      ...still,
      up: rise(t, 0, UP_BY),
      down: rise(t, DOWN_FROM, GONE_BY),
      isHeld: true,
    };
  }
  if (stage === 'withdrawing') {
    return {
      ...still,
      out: 1 - rise(t, 0.05, COME_AWAY),
      shut: 1 - rise(t, 0, 0.15),
    };
  }
  return still;
}

function gazeOfPocketing({
  stage,
  actFor: t,
  aim,
  yaw,
  elevation,
}: Pocketing['act']) {
  const resting = { yaw, elevation };
  const eyes = { ...aim, elevation: EYES_ELEVATION };
  if (stage === 'reaching') return mixed(resting, aim, rise(t, 0, 0.4));
  if (stage === 'raising') {
    return t < DOWN_FROM
      ? mixed(aim, eyes, rise(t, 0.05, UP_BY))
      : mixed(eyes, resting, rise(t, DOWN_FROM, GONE_BY));
  }
  return stage === 'withdrawing'
    ? mixed(aim, resting, rise(t, 0, COME_AWAY))
    : aim;
}

/**
 * A body taking a matchbox, `dt` seconds on, its feet rooted and its gaze the
 * act's. Its hand closes on the box and stays there until `input` has the
 * world's answer: told it is done, it looks the box over and pockets it;
 * refused, it comes away empty.
 */
export function pocketing(
  player: Pocketing,
  { told }: Input,
  dt: number,
): Player {
  const { pose, act } = player;
  const { stage, yaw, elevation } = act;
  const t = act.actFor + dt;
  let next: Pocketing['act'] = { ...act, actFor: t };
  let cues = NO_CUES;
  if (stage === 'reaching' && t >= REACH_TIME) {
    next = { ...act, stage: 'asking', actFor: 0 };
  } else if (stage === 'asking' && told !== null) {
    next = {
      ...act,
      stage: told === 'done' ? 'raising' : 'withdrawing',
      actFor: 0,
    };
    if (told === 'done') cues = [{ cue: 'matchbox' }];
  } else if (
    (stage === 'raising' && t >= GONE_BY) ||
    (stage === 'withdrawing' && t >= COME_AWAY)
  ) {
    return { ...player, pose: { ...pose, yaw, elevation }, act: null, cues };
  }
  return {
    ...player,
    pose: { ...pose, ...gazeOfPocketing(next) },
    act: next,
    cues,
  };
}
