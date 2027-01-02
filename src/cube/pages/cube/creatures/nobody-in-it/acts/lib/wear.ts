import { amid, clamp01, lerp, ramp, smoothstep } from '@/scene/shared/lib/ease';

import { blended, plus, times, type Vec3 } from '@/cube/entities/world';
import { heading } from '@/cube/features/happenings';

import { facingYaw, gapBetween, outFromWall } from '../../../roam';
import { type Hair, offPaper, partsOf, PER_UNIT } from '../../figure';
import { EYES_UP, type Head } from '../../heads';
import { WEARS } from '../../night';
import {
  atEase,
  heldOn,
  hipsOf,
  idling,
  planted,
  type Posture,
  type Stance,
} from './posture';
import { swivelledBy } from './walk';

/** How far a face reaches back laid flat, in units, and as round as it was; and how far before the front of a thing its hairs lie. */
const FLAT_BACK = 18;
const ROUND_BACK = 125;
const HAIRS_OFF = 5;
/** How far round a head it still goes, laid flat. */
const FLATTENED = 0.12;

/** How high up it is its beard ends, in units, which it comes down on. */
const CHIN = offPaper({ x: 365, y: 636 }, 0)[1] - 12;

/** How long its legs are once they hang, and how far forward its feet are as it sits, in units. */
const HANG = 58;
const SPRAWL = 95;

/** What its legs do as it hangs there, in units: swing, and kick whatever it is on. */
const kicking = (t: number, nth: 0 | 1): Vec3 => {
  const swings = Math.sin(1.9 * t + nth * 2.1);
  return [14 + 12 * swings, 4 * Math.max(0, swings), (nth - 0.5) * -8];
};

/** `into` seconds of putting itself on `head`, from before it, its face to it, to before it again with its back to it. */
export function wearing(
  head: Head,
  lines: Parameters<typeof partsOf>[0],
  into: number,
  t: number,
): Posture {
  const { on, eyesUp, scale, combed, behind, spot } = head;
  const { asks, granted, turns, rises, leans, tucks } = WEARS;
  const { droops, slides, gets_up } = WEARS;
  const turned = smoothstep(turns.from, turns.to, into);
  const risen = smoothstep(rises.from, rises.to, into);
  const lies = ramp(into, leans.from, leans.to) ** 2;
  const slid = ramp(into, slides.from, slides.to) ** 2;
  const up = smoothstep(gets_up.from, gets_up.to, into);
  const sat = smoothstep(slides.to - 0.15, slides.to + 0.35, into);
  const flat = lies * (1 - sat);
  const big = lerp(lerp(1, scale, risen), 1, up);

  const highest = eyesUp - EYES_UP * PER_UNIT * scale;
  const seat = -CHIN * PER_UNIT * scale;
  const raised = lerp(lerp(highest * risen, seat, slid), 0, up);
  const off = gapBetween(spot.at, on.at);
  const comes = smoothstep(slides.from - 0.3, slides.from + 0.3, into);
  const near = lerp(FLAT_BACK, ROUND_BACK, sat) * PER_UNIT * scale;
  const out = lerp(lerp(off, near + behind * comes, lies), off, up);
  const yaw = facingYaw(on) + Math.PI * (1 - turned);
  const at = { ...outFromWall(on, out), yaw };

  const ease = atEase(t);
  const looksUp = amid(into, 0.4, 2, 0.6);
  const looksDown = amid(into, 1.7, asks + 0.2, 0.6);
  const stance: Stance = {
    hoisted: raised,
    scale: big,
    nods: lerp(
      ease.nods - 0.25 * looksUp + 0.22 * looksDown,
      0,
      lies * (1 - up),
    ),
    tilt:
      ease.tilt * (1 - lies) +
      0.16 * amid(into, asks + 1.6, granted, 0.7) +
      0.05 * amid(into, droops + 0.4, slides.to, 0.5),
  };
  const swivels = swivelledBy(
    stance,
    Math.PI * turned,
    amid(into, turns.from, turns.to, 0.4),
  );
  const held = heldOn(at, swivels.stance);

  const floor = planted({ ...spot.at, yaw }, stance, swivels.steps);
  const under = planted(at, stance);
  const hips = hipsOf(held);
  const turn = heading(yaw);
  const unit = PER_UNIT * big;
  const hung = smoothstep(tucks.from, tucks.to, into);
  // On a thing too low for its legs to hang it has them out before it from the first.
  const squats = clamp01(-highest / (PER_UNIT * scale * HANG));
  const foot = (nth: 0 | 1): Vec3 => {
    const [hip, before] = [hips[nth], floor[nth]];
    const hangs = plus(
      hip,
      turn(times(plus([0, -HANG, 0], kicking(t, nth)), unit)),
    );
    const [x, , z] = plus(
      hip,
      turn([SPRAWL * unit, 0, (0.5 - nth) * 30 * unit]),
    );
    const loose = blended(hangs, [x, 0, z], Math.max(sat, squats));
    const [u, y, v] = blended(blended(before, loose, hung), under[nth], up);
    return [u, Math.max(0, y), v];
  };

  const idle = idling(t);
  const talks = amid(into, tucks.to, slides.from, 0.8);
  const drooped = smoothstep(droops, droops + 0.25, into) * (1 - up);
  const jolt = Math.exp(-3 * Math.max(0, into - droops - 0.2));
  const { hairs } = partsOf(lines);
  return {
    held,
    gesture: {
      ...idle,
      wraps: lerp(1, FLATTENED, flat),
      look: [
        idle.look[0] * (1 - 0.3 * talks),
        idle.look[1] + 9 * looksUp - 9 * looksDown,
      ],
      drips: idle.drips + 10 * drooped,
      slips: [
        0.06 * drooped,
        drooped * (0.55 + 0.12 * jolt * Math.sin(14 * (into - droops))),
      ],
      splays: 3 * talks * clamp01(Math.sin(0.9 * t)),
    },
    feet: [foot(0), foot(1)],
    hairs: (name): Hair | null => {
      const rooted = hairs.get(name);
      // One that stood over the top of a thing is before the front of it once it slides down that.
      const lain = (combed.has(name) ? lies : comes) * (1 - sat);
      if (rooted === undefined || lain === 0) return null;
      const forth = -FLAT_BACK + HAIRS_OFF - rooted.grows[0];
      return { pushed: [forth * lain, 0, 0], twisted: 0, folded: 0 };
    },
  };
}
