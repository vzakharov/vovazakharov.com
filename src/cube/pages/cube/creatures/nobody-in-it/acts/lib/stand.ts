import { amid, clamp01, lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import { EYE_HEIGHT } from '@/cube/shared/lib/body';

import type { Spot } from '../../../roam';
import { BENT_HAIRS, type Hair, PER_UNIT } from '../../figure';
import { EYES_UP } from '../../heads';
import { COUNTS, MIRRORS, OFFERS } from '../../night';
import {
  atEase,
  heldOn,
  idling,
  NO_HAIR_ASTIR,
  planted,
  type Posture,
  type Stance,
} from './posture';
import { swivelledBy } from './walk';

/** How big it is as it is offered, which is a person's size and a little over. */
const OFFERED = 0.5;

/** How high its soles are where its glasses are at somebody's eyes. */
const upTo = (size: number): number => EYE_HEIGHT - EYES_UP * PER_UNIT * size;

/** `into` seconds of offering itself at `spot`, which looks at the way in: its back to that, and up. */
export function offering({ at }: Spot, into: number, t: number): Posture {
  const { turns, rises, invites, pleads, gives_up, sinks, turns_back } = OFFERS;
  const away =
    smoothstep(turns.from, turns.to, into) -
    smoothstep(turns_back.from, turns_back.to, into);
  const up =
    smoothstep(rises.from, rises.to, into) -
    smoothstep(sinks.from, sinks.to, into);
  const ease = atEase(t);
  const size = lerp(1, OFFERED, up);
  // Over its shoulder, at whoever does not come.
  const [first = 0] = invites;
  const glances =
    0.5 * amid(into, first + 2, first + 5, 0.8) -
    0.45 * amid(into, pleads + 3.4, pleads + 6.5, 0.9) +
    0.5 * amid(into, gives_up - 3, gives_up + 1.4, 0.8);
  const stance: Stance = {
    scale: size,
    hoisted: upTo(OFFERED) * up,
    nods: ease.nods * (1 - up) + 0.03 * up * Math.sin(0.9 * t),
    tilt: ease.tilt + 0.05 * up * Math.sin(0.62 * t),
  };
  const turning =
    amid(into, turns.from, turns.to, 0.4) +
    amid(into, turns_back.from, turns_back.to, 0.4);
  const swivels = swivelledBy(stance, Math.PI * away, turning);
  const standing = { ...at, yaw: at.yaw + Math.PI * away };
  const idle = idling(t);
  return {
    held: heldOn(
      { ...standing, yaw: standing.yaw + glances * up },
      swivels.stance,
    ),
    gesture: {
      ...idle,
      look: [
        lerp(
          idle.look[0],
          12 * Math.sign(glances),
          clamp01(3 * Math.abs(glances)),
        ),
        idle.look[1],
      ],
    },
    feet: planted(standing, stance, swivels.steps),
    hairs: NO_HAIR_ASTIR,
  };
}

/** Which of its hairs is counted when, in seconds. */
const CALLED: ReadonlyMap<string, number> = new Map(
  Object.keys(BENT_HAIRS).map((name, nth) => [
    name,
    COUNTS.from + nth * COUNTS.apart,
  ]),
);

/** How long a hair is up as it is counted, and how high, in units. */
const HOPS = { takes: 0.55, up: 34 };

function counted(name: string, into: number): Hair | null {
  const at = CALLED.get(name);
  if (at === undefined || into < at - 0.2 || into > at + HOPS.takes) {
    return null;
  }
  const hop = ramp(into, at, at + HOPS.takes);
  return {
    pushed: [0, HOPS.up * Math.sin(Math.PI * hop), 0],
    twisted: 0.5 * Math.sin(2 * Math.PI * hop),
    folded: amid(into, at - 0.2, at + 0.12, 0.14),
  };
}

/** `into` seconds of counting its hairs at `spot`, and waiting for the last of them. */
export function counting({ at }: Spot, into: number, t: number): Posture {
  const { from, apart, wonders, rejoins, last, adds_up } = COUNTS;
  const ease = atEase(t);
  const idle = idling(t);
  const calls = amid(into, from - 0.6, wonders - 1.4, 0.8);
  const gone = clamp01((into - from) / (9 * apart));
  const searches = amid(into, wonders + 0.8, rejoins, 0.8);
  const sees = amid(into, rejoins, last + 1.4, 0.7);
  const sulks = amid(into, adds_up, adds_up + 6, 1);
  const yaw = at.yaw + 0.75 * searches * Math.sin(1.7 * (into - wonders - 0.8));
  const stance: Stance = {
    ...ease,
    nods: ease.nods - 0.12 * calls + 0.16 * searches + 0.12 * sulks,
    tilt: ease.tilt + 0.12 * calls * (1 - 2 * gone) + 0.14 * sees,
  };
  return {
    held: heldOn({ ...at, yaw }, stance),
    gesture: {
      ...idle,
      look: [
        lerp(idle.look[0], lerp(12, -12, gone), calls),
        idle.look[1] * (1 - calls) + 11 * calls - 8 * sulks,
      ],
      drips: idle.drips + 8 * sulks,
    },
    feet: planted(at, stance),
    hairs: (name) => counted(name, into),
  };
}

/** `into` seconds of standing up before the mirror at `spot`, its face to it. */
export function mirrored({ at }: Spot, into: number, t: number): Posture {
  const { rises, asks, sees, promises, sinks } = MIRRORS;
  const up =
    smoothstep(rises.from, rises.to, into) -
    smoothstep(sinks.from, sinks.to, into);
  const ease = atEase(t);
  const idle = idling(t);
  const peers = amid(into, asks - 1.5, sees - 0.5, 1);
  const doubts = amid(into, sees, sees + 4, 0.7);
  const nods = amid(into, promises, promises + 3, 0.4);
  const stance: Stance = {
    scale: 1,
    hoisted: upTo(1) * up,
    nods:
      ease.nods * (1 - up) +
      0.16 * peers +
      0.12 * nods * Math.sin(5 * (into - promises)),
    tilt: ease.tilt + 0.2 * doubts - 0.12 * peers,
  };
  return {
    held: heldOn(at, stance),
    gesture: {
      ...idle,
      look: [idle.look[0] * (1 - peers), idle.look[1] * (1 - peers)],
    },
    feet: planted(at, stance),
    hairs: NO_HAIR_ASTIR,
  };
}
