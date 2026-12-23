import { minus, times, type Vec3 } from '@/cube/entities/world';

import { bearing, footOf, gazeAt, mixed } from './arm';
import { rise } from './ease';
import { type Acting, type Cue, NO_CUES, type Player } from './player';
import type { Input } from './step';
import { AT_REST, hasCaught, isRasping, stroked } from './stroke';

type Striking = Acting<'striking'>;

/** Seconds the hands take up before the eyes. */
const RAISE_TIME = 0.5;
/** Seconds the match flares before the hand carries it off, and to the mannequin. */
const FLARE_TIME = 0.6;
const CARRY_TIME = 0.6;
/** Seconds the flame is held to the mannequin at the least, answered or not. */
const HELD_TO = 0.4;
/** Seconds a hand lingers at the mannequin once answered, and then goes down in. */
const LINGERS = 0.35;
const LOWER_TIME = 0.55;
/** Seconds after the world's yes before the match, its work done, is shaken out. */
const SHAKEN_OUT = 0.5;
/** Seconds of walking that put the hands down with the match unstruck. */
const WALKS_OFF = 0.35;

/** How high on a mannequin the flame is put, and how far this side of its middle. */
const CHEST = { up: 0.235, off: 0.03 };

/** The `player` getting out a match for the mannequin whose feet are at `feet`. */
export function strikeAt(player: Player, feet: Vec3): Striking {
  const { pose } = player;
  const { away } = bearing(pose, footOf(feet));
  const [east, , south] = minus(feet, [pose.u, 0, pose.v]);
  const [u, , v] = minus(
    feet,
    times([east, 0, south], CHEST.off / Math.max(away, CHEST.off)),
  );
  const to: Vec3 = [u, CHEST.up, v];
  const { yaw, elevation } = pose;
  return {
    ...player,
    act: {
      act: 'striking',
      stage: 'raising',
      actFor: 0,
      yaw,
      elevation,
      aim: gazeAt(pose, to),
      to,
      stroke: AT_REST,
      match: 'fresh',
      walked: 0,
      reached: false,
    },
    cues: NO_CUES,
  };
}

/**
 * Where the hands of a body `striking` are: `up` of the way from hanging down
 * to before the eyes, and the right one `out` of the way from there to the
 * mannequin; and how long, in seconds, the match has been as it is.
 */
export function handsStriking({ stage, actFor: t, reached }: Striking['act']) {
  if (stage === 'raising') {
    return { up: rise(t, 0, RAISE_TIME), out: 0, matchFor: t };
  }
  if (stage === 'carrying') {
    return { up: 1, out: rise(t, 0, CARRY_TIME), matchFor: FLARE_TIME + t };
  }
  if (stage === 'touching') {
    return { up: 1, out: 1, matchFor: FLARE_TIME + CARRY_TIME + t };
  }
  if (stage === 'lowering') {
    const from = reached ? LINGERS : 0;
    return {
      up: 1 - rise(t, from, from + LOWER_TIME),
      out: reached ? 1 - rise(t, from, from + LOWER_TIME) : 0,
      matchFor: t,
    };
  }
  return { up: 1, out: 0, matchFor: t };
}

/** Whether `input` walks: what takes the body away from a match not yet struck. */
const walks = ({ walk, strafe }: Input): boolean => walk !== 0 || strafe !== 0;

/** What the act of a body `striking` becomes `dt` seconds on, its clock already moved. */
function struck(
  act: Striking['act'],
  was: Striking['act'],
  input: Input,
  dt: number,
): { act: Striking['act'] | null; cues: readonly Cue[] } {
  const { stage, actFor: t, reached } = act;
  const to = (
    next: Striking['act']['stage'],
    cues: readonly Cue[] = NO_CUES,
    over: Partial<Pick<Striking['act'], 'match' | 'reached'>> = {},
  ) => ({ act: { ...act, stage: next, actFor: 0, ...over }, cues });
  if (stage === 'raising' && t >= RAISE_TIME) return to('poised');
  if (stage === 'poised') {
    const walked = walks(input) ? act.walked + dt : 0;
    if (walked >= WALKS_OFF) return to('lowering');
    const stroke = stroked(act.stroke, input, dt);
    if (hasCaught(stroke)) {
      return to('flaring', [{ cue: 'match', does: 'flares' }], {
        match: 'lit',
      });
    }
    const rasps = isRasping(stroke) && !isRasping(act.stroke);
    return {
      act: { ...act, stroke, walked },
      cues: rasps ? [{ cue: 'match', does: 'rasps' }] : NO_CUES,
    };
  }
  if (stage === 'flaring' && t >= FLARE_TIME) return to('carrying');
  if (stage === 'carrying' && t >= CARRY_TIME) return to('touching');
  if (stage === 'touching' && t >= HELD_TO && input.told !== null) {
    return input.told === 'done'
      ? to('lowering', NO_CUES, { reached: true })
      : to('lowering', [{ cue: 'match', does: 'goes out' }], {
          reached: true,
          match: 'out',
        });
  }
  if (stage === 'lowering') {
    if (t >= LOWER_TIME + (reached ? LINGERS : 0)) {
      return { act: null, cues: NO_CUES };
    }
    if (act.match === 'lit' && was.actFor < SHAKEN_OUT && t >= SHAKEN_OUT) {
      return {
        act: { ...act, match: 'out' },
        cues: [{ cue: 'match', does: 'goes out' }],
      };
    }
  }
  return { act, cues: NO_CUES };
}

/**
 * A body lighting a mannequin, `dt` seconds on, its feet rooted and its gaze
 * on the mannequin. The hands come up, the box in the left and a match in the
 * right, and wait for a `stroked` that catches; walking off puts them down.
 * The match flares, is put to the mannequin and held there until `input` has
 * the world's answer; refused, it goes out there and then.
 */
export function striking(player: Striking, input: Input, dt: number): Player {
  const { pose, act: was } = player;
  const t = was.actFor + dt;
  const { act, cues } = struck({ ...was, actFor: t }, was, input, dt);
  const { yaw, elevation, aim, stage } = was;
  const gaze =
    stage === 'raising'
      ? mixed({ yaw, elevation }, aim, rise(t, 0, RAISE_TIME))
      : aim;
  return { ...player, pose: { ...pose, ...gaze }, act, cues };
}
