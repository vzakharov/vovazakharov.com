import type { Find } from '@/cube/entities/world';

import { gazeAt, gazeBetween } from './arm';
import { NO_CUES } from './cue';
import { rise } from './ease';
import type { Acting, Player } from './player';
import type { Input } from './step';

type Pocketing = Acting<'pocketing'>;

/** Seconds the hand takes to reach the find and close on it. */
const REACH_TIME = 0.5;
/** Seconds the find takes up before the eyes. */
const UP_BY = 0.45;
/** When it goes down again, in seconds from when it left where it lay, and when it is gone. */
const LOOKED_AT = {
  matchbox: { downFrom: 2.9, goneBy: 3.35 },
  matches: { downFrom: 0.95, goneBy: 1.4 },
} as const;
/** When the left hand comes to the drawer and goes, twice over, and moves it between. */
const DRAWER = {
  opens: { comes: [0.6, 0.95], moves: [1, 1.3], goes: [1.35, 1.65] },
  shuts: { comes: [2, 2.3], moves: [2.35, 2.6], goes: [2.6, 2.9] },
} as const;
/** Seconds an empty hand takes to come away. */
const COME_AWAY = 0.45;

/** Where the eyes rest on a find held before them, in radians under the horizon. */
const EYES_ELEVATION = -0.12;

/** The `player` reaching for `find`, in its room, from a standstill. */
export function reachForFind(player: Player, find: Find): Pocketing {
  const { yaw, elevation } = player.pose;
  return {
    ...player,
    act: {
      act: 'pocketing',
      stage: 'reaching',
      actFor: 0,
      find,
      yaw,
      elevation,
      aim: gazeAt(player.pose, find.at),
    },
    cues: NO_CUES,
  };
}

/**
 * Where the hands of a body `pocketing` are: the right `out` of the way to the
 * find from hanging down, `shut` on it, and, once the find `isHeld`, `up` of
 * the way from where it lay to before the eyes and then `down` of the way out
 * of sight; the left `helping` of the way to a matchbox's drawer, which is
 * `drawn` of the way out.
 */
export function foundOf({ stage, actFor: t, find }: Pocketing['act']) {
  const still = {
    out: 1,
    shut: 1,
    up: 0,
    down: 0,
    isHeld: false,
    helping: 0,
    drawn: 0,
  };
  if (stage === 'reaching') {
    return {
      ...still,
      out: rise(t, 0, REACH_TIME * 0.8),
      shut: rise(t, REACH_TIME * 0.6, REACH_TIME),
    };
  }
  if (stage === 'raising') {
    const { downFrom, goneBy } = LOOKED_AT[find.as];
    const { opens, shuts } = DRAWER;
    const held = {
      ...still,
      up: rise(t, 0, UP_BY),
      down: rise(t, downFrom, goneBy),
      isHeld: true,
    };
    if (find.as === 'matches') return held;
    return {
      ...held,
      helping:
        rise(t, ...opens.comes) -
        rise(t, ...opens.goes) +
        rise(t, ...shuts.comes) -
        rise(t, ...shuts.goes),
      drawn: rise(t, ...opens.moves) - rise(t, ...shuts.moves),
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
  find,
}: Pocketing['act']) {
  const resting = { yaw, elevation };
  const eyes = { ...aim, elevation: EYES_ELEVATION };
  if (stage === 'reaching') return gazeBetween(resting, aim, rise(t, 0, 0.4));
  if (stage === 'raising') {
    const { downFrom, goneBy } = LOOKED_AT[find.as];
    return t < downFrom
      ? gazeBetween(aim, eyes, rise(t, 0.05, UP_BY))
      : gazeBetween(eyes, resting, rise(t, downFrom, goneBy));
  }
  return stage === 'withdrawing'
    ? gazeBetween(aim, resting, rise(t, 0, COME_AWAY))
    : aim;
}

/**
 * A body taking a find, `dt` seconds on, its feet rooted and its gaze the
 * act's. Its hand closes on the find and stays there until `input` has the
 * world's answer: told it is done, it looks the find over, opening a matchbox
 * on the matches in it, and pockets it; refused, it comes away empty.
 */
export function pocketing(
  player: Pocketing,
  { told }: Input,
  dt: number,
): Player {
  const { pose, act } = player;
  const { stage, actFor, yaw, elevation } = act;
  const t = actFor + dt;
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
    if (told === 'done' && act.find.as === 'matches') {
      cues = [{ cue: 'match', does: 'comes up' }];
    }
  } else if (
    (stage === 'raising' && t >= LOOKED_AT[act.find.as].goneBy) ||
    (stage === 'withdrawing' && t >= COME_AWAY)
  ) {
    return { ...player, pose: { ...pose, yaw, elevation }, act: null, cues };
  } else if (stage === 'raising' && act.find.as === 'matchbox') {
    const [opensAt] = DRAWER.opens.moves;
    if (actFor < opensAt && t >= opensAt) cues = [{ cue: 'matchbox' }];
  }
  return {
    ...player,
    pose: { ...pose, ...gazeOfPocketing(next) },
    act: next,
    cues,
  };
}
