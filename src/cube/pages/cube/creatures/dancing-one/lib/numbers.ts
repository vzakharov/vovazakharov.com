import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { yawBetween } from '@/cube/shared/lib/turn';
import type { Vec3 } from '@/cube/entities/world';

import {
  type Body,
  bodyBetween,
  bodyOn,
  type Feet,
  feetOn,
  moved,
  type Pair,
} from './pose';
import {
  dancing,
  type Dice,
  during,
  landed,
  type Stepped,
  type Struck,
  summed,
  TAP_EVERY,
  walking,
} from './steps';

/** An instant of a number: `sec` seconds into it, `outOf` those it takes. */
export type Timed = { sec: number; outOf: number };

/** A number's instant, its chances, and how much of the night is `nightSpent`, 0 to 1. */
type Stage = Timed & { throws: Dice; nightSpent: number };

/** What both of them are doing, and what is heard of it. */
export type Shown = Pair & { struck: Struck[] };

/** One thing the two of them do of a night. */
export type Number = (stage: Stage) => Shown;

/** Looking to the door, which a player comes in by. */
export const TO_DOOR = -Math.PI / 2;

/** How loud the feet are on the tiles. */
export const LOUD = 0.34;

export const floorOf = ({ u, v, up }: Body | Feet): Vec3 => [u, up, v];

/** The taps of `steps` at `t`, off the floor under `feet`. */
export const taps = (
  steps: (beat: number) => Stepped | null,
  t: number,
  feet: Feet,
  loudness = LOUD,
): Struck[] =>
  landed(steps, t, { cue: 'knock', loudness, source: floorOf(feet) });

/** `struck` as told by a clock `later` seconds ahead of theirs. */
const moving = (struck: readonly Struck[], later: number): Struck[] =>
  struck.map((stroke) => ({ ...stroke, landsAt: stroke.landsAt + later }));

/** How it stirs with nothing to do. */
export const swaying = (t: number): Partial<Body> => ({
  lean: 0.025 * Math.sin(t * 1.1),
  nod: 0.06 * Math.sin(t * 0.7),
});

/** A leap from `from` to `to`, `share` of the way through it, `high` room sides over the straight line. */
export function leapt(
  feet: Feet,
  [from, to]: readonly [Vec3, Vec3],
  share: number,
  high = 0.05,
): Feet {
  const tucked = 4 * share * (1 - share);
  return moved(
    {
      ...feet,
      u: lerp(from[0], to[0], share),
      up: lerp(from[1], to[1], share) + high * tucked,
      v: lerp(from[2], to[2], share),
    },
    { leftUp: 40 * tucked, rightUp: 40 * tucked, leftAside: 40 * tucked },
  );
}

/** The beats of a phrase it is shown, and as many again for it to try. */
const PHRASE = 8;
/** Beats it then has to be proud of it, or not. */
const AFTER = 5;
const ROUND = 2 * PHRASE + AFTER;

/** A lesson: the feet show it a phrase, it does that over, without a sound, having nothing to make one with. It gets better at it as the night goes. */
export const lesson: Number = ({ sec: t, throws, nightSpent: gone }) => {
  const round = Math.floor(t / (ROUND * TAP_EVERY));
  const into = t - round * ROUND * TAP_EVERY;
  const nthOf = (beat: number) => round * PHRASE + beat;
  const isWrong = (beat: number) =>
    throws.share(nthOf(beat)) < lerp(0.5, 0.08, gone);
  const isGood =
    Array.from({ length: PHRASE }, (_, beat) => isWrong(beat)).filter(Boolean)
      .length < 2;
  const phrase = (beat: number): Stepped | null =>
    beat >= 0 && beat < PHRASE ? throws.step(nthOf(beat)) : null;
  /** What the feet do: the phrase, and then a jump for joy or a toe tapped at it. */
  const shows = (beat: number): Stepped | null =>
    beat < 2 * PHRASE
      ? phrase(beat)
      : beat < ROUND - 1
        ? { does: isGood ? 'hop' : 'tap', foot: 'right' }
        : null;
  const tries = (beat: number): Stepped | null => {
    const step = phrase(beat - PHRASE);
    if (step === null || !isWrong(beat - PHRASE)) return step;
    return { ...step, foot: step.foot === 'left' ? 'right' : 'left' };
  };
  const [half, full, end] = [
    PHRASE * TAP_EVERY,
    2 * PHRASE * TAP_EVERY,
    ROUND * TAP_EVERY,
  ];
  const watching = during(into, [half - 0.5, half + 0.5, end - 0.8, end]);
  const judged = during(into, [full, full + 0.7, end - 0.8, end]);
  const beat = Math.floor(into / TAP_EVERY);
  const isAstray =
    beat >= PHRASE && beat < 2 * PHRASE && isWrong(beat - PHRASE);
  const phase = into / TAP_EVERY - beat;
  const astray = isAstray ? Math.sin(Math.PI * phase) ** 2 : 0;
  const feet = moved(
    feetOn({ u: 0.37, v: 0.33, yaw: TO_DOOR + 0.9 * watching }),
    dancing(shows, into),
  );
  const body = moved(
    bodyOn(
      { u: 0.64, v: 0.42, yaw: TO_DOOR - 0.35 },
      {
        lean: 0.025 * Math.sin(t * 1.1) + 0.16 * astray,
        nod: judged * (isGood ? -0.15 : 0.5) + 0.12 * (1 - watching),
        leftSleeve: judged * (isGood ? 0.5 : -0.6) + 0.35 * astray,
        rightSleeve: -0.55 + judged * (isGood ? 0.95 : -0.75) + 0.3 * astray,
        crumple: isGood ? 0 : 0.1 * judged,
      },
    ),
    dancing(tries, into, 1.45),
  );
  return { body, feet, struck: moving(taps(shows, into, feet), t - into) };
};

/** Where on the floor they run round after each other, and how far out each keeps. */
const RING = { u: 0.5, v: 0.4 };
const OUT = { body: [0.19, 0.1], feet: [0.27, 0.14] } as const;
const LAPS = 3;
const CHASED = 24;
const PUFFED = 6;

/** A chase: it is after its feet with both sleeves out, till they turn and are after it. */
export const chase: Number = ({ sec: t, throws }) => {
  const back = CHASED + PUFFED;
  const run = smoothstep(0, CHASED, t) - smoothstep(back, back + CHASED, t);
  const angle = 2 * Math.PI * LAPS * run - 0.6;
  const about = Math.PI * smoothstep(back - 3.5, back - 1, t);
  const onRing = ([east, south]: readonly [number, number], ahead: number) => {
    const [cos, sin] = [Math.cos(angle + ahead), Math.sin(angle + ahead)];
    return {
      u: RING.u + east * cos,
      v: RING.v + south * sin,
      yaw: Math.atan2(south * cos, -east * sin) + about,
    };
  };
  const isRunning = t < CHASED - 1 || (t > back + 1 && t < back + CHASED - 1);
  const over = back + CHASED;
  // Out of breath between, and at the end a phrase to have the last word.
  const steps = (beat: number): Stepped | null => {
    const at = beat * TAP_EVERY;
    if (at < CHASED - 1 || (at > back + 0.5 && at < over - 1))
      return walking(beat);
    return at > over + 5 ? throws.step(beat) : null;
  };
  const puffing =
    during(t, [CHASED - 2, CHASED, back - 1, back]) +
    during(t, [over - 1, over + 1, over + 6, over + 9]);
  const pants = puffing * (0.5 + 0.5 * Math.sin(t * 7));
  const [chasing, fleeing] = [
    1 - smoothstep(CHASED - 2, CHASED, t),
    during(t, [back - 1, back + 1, over - 2, over]),
  ];
  const feet = moved(
    feetOn(onRing(OUT.feet, 0.95), { dip: 34 * pants }),
    dancing(steps, t, isRunning ? 1.5 : 1),
  );
  const stride = Math.sin((Math.PI * t) / TAP_EVERY) * (chasing + fleeing);
  const body = bodyOn(onRing(OUT.body, 0), {
    reach: 1.05 * chasing,
    leftSleeve: 0.45 * chasing + 0.75 * fleeing - 0.45 * puffing,
    rightSleeve: -0.55 + 0.05 * chasing + 0.85 * fleeing - 0.5 * puffing,
    bow: 0.14 * chasing - 0.08 * fleeing + 0.12 * puffing,
    nod: 0.25 * pants,
    crumple: 0.1 * puffing + 0.04 * pants,
    leftAhead: 46 * stride,
    rightAhead: -46 * stride,
  });
  return { body, feet, struck: taps(steps, t, feet) };
};

/** Where it goes to be by itself. */
const APART = [
  { u: 0.3, v: 0.5, yaw: TO_DOOR + 0.8 },
  { u: 0.72, v: 0.5, yaw: TO_DOOR - 0.5 },
  { u: 0.5, v: 0.52, yaw: TO_DOOR },
] as const;

/** When a toe is put to it, in seconds. */
const NUDGED = [35, 38.5, 42];

/** A sulk: it lies down in a heap of its own trousers, the feet dancing on without it, until they mind that. */
export const sulk: Number = ({ sec: t, throws }) => {
  const at = APART[Math.floor(throws.share(0) * APART.length)] ?? APART[2];
  const way = at.u < 0.45 ? 1 : -1;
  const [far, near] = [
    { u: 0.5, v: 0.28 },
    { u: at.u + way * 0.15, v: at.v - 0.05 },
  ];
  const comes = smoothstep(27, 32, t);
  const toIt = way === 1 ? Math.PI : 0;
  const up = smoothstep(48, 66, t);
  const isGlad = t > 68;
  const steps = (beat: number): Stepped | null => {
    const now = beat * TAP_EVERY;
    if (now < 21) return throws.step(beat + 1);
    if (now > 27 && now < 31.5) return walking(beat);
    // Softly, one foot and the other, for it to come in on.
    if (now > 45) return isGlad ? { does: 'hop', foot: 'left' } : walking(beat);
    return null;
  };
  const nudge = summed(NUDGED, (when) =>
    during(t, [when - 0.4, when, when, when + 0.5]),
  );
  const rocked = summed(NUDGED, (when) => {
    const since = Math.max(0, t - when);
    return Math.sin(since * 7) * Math.exp(-1.6 * since);
  });
  const feet = moved(
    feetOn({
      u: lerp(far.u, near.u, comes),
      v: lerp(far.v, near.v, comes),
      yaw: yawBetween(TO_DOOR, toIt, smoothstep(23, 26, t)),
    }),
    { ...dancing(steps, t), rightAhead: 110 * nudge, rightUp: 26 * nudge },
  );
  const beaten = Math.sin((Math.PI * t) / TAP_EVERY) ** 2;
  const heap = smoothstep(0, 6, t) * (1 - up);
  const body = bodyBetween(
    bodyOn(at, {
      ...swaying(t),
      rightSleeve: -0.55 + 1.05 * smoothstep(66, 69, t),
    }),
    bodyOn(at, {
      crumple: 0.86,
      leftSleeve: 0.12,
      rightSleeve: -1.1,
      nod: 0.75 - 0.25 * smoothstep(46, 50, t) * beaten,
      lean: 0.14 * way * -1,
    }),
    heap,
  );
  const struck = [
    ...taps(steps, t, feet, t > 44 ? 0.2 : LOUD),
    ...NUDGED.map((when) => ({
      landsAt: when,
      cue: 'rustle' as const,
      loudness: 0.4,
      source: floorOf(body),
    })),
  ];
  return {
    body: { ...body, lean: body.lean + 0.09 * way * -1 * rocked },
    feet: { ...feet, dip: 40 * clamp01(comes) * during(t, [32, 34, 46, 49]) },
    struck,
  };
};
