import { pick } from '@/kernel/shared/lib/collections';

import { clamp01, lerp, smoothstep } from '@/scene/shared/lib/ease';

import { yawBetween } from '@/cube/shared/lib/turn';

import { bodyOn, type Feet, feetOn, moved, onBody } from '../../figure';
import {
  floorOf,
  leapt,
  LOUD,
  type Number,
  swaying,
  taps,
  TO_DOOR,
} from './stage';
import {
  dancing,
  during,
  type Stepped,
  type Struck,
  summed,
  TAP_EVERY,
  walking,
} from './steps';

/** The stall that is shut: the middle of its door, where one stands behind it, and its pan's seat. */
const SHUT = {
  u: 0.305,
  v: 0.69,
  inside: 0.742,
  seat: 0.885,
  high: 0.088,
} as const;
/** How far to the side of that door it waits, so that who comes in sees what is under it. */
const ASIDE = 0.1;
const TO_STALL = Math.PI / 2;
/** The middle of that door, looked at from inside. */
export const SHUT_DOOR = { ...pick(SHUT, 'u', 'v'), yaw: TO_DOOR };

/** When it knocks, in beats from the first of a round, and when the feet answer it, and when rounds begin. */
const ASKS = [0, 1, 1.5, 2, 3];
const ANSWERS = [5, 6];
const KNOCKS_AT = [34, 52, 70].map((beat) => beat * TAP_EVERY);

/** Somebody is in: the feet shut themselves in a stall, seen under its door, and it stands and waits, and knocks. */
export const shutIn: Number = ({ sec: t, throws }) => {
  const asked = throws.share(1) < 0.5 ? 2 : 3;
  const rounds = KNOCKS_AT.slice(0, asked);
  const gives = (KNOCKS_AT[asked - 1] ?? 0) + 11 * TAP_EVERY;
  const beatsOf = (beats: readonly number[]) =>
    rounds.flatMap((from) => beats.map((beat) => from + beat * TAP_EVERY));
  const pounds = beatsOf(ASKS);
  const answers = beatsOf(ANSWERS);

  // In under the door, bent double, and out of sight on the pan when it looks.
  const [inside, turned] = [smoothstep(2, 5, t), smoothstep(5, 6.5, t)];
  const [onPan, offPan] = [
    clamp01((t - gives) / 0.7),
    clamp01((t - gives - 19) / 0.7),
  ];
  const out = smoothstep(gives + 21, gives + 25, t);
  const round = smoothstep(gives + 25, gives + 29, t);
  const isDone = t > gives + 31.5;
  const ducks =
    during(t, [1, 2.4, 4.4, 5.6]) +
    during(t, [gives + 20, gives + 21.4, gives + 24, gives + 25.5]);
  const answered = summed(answers, (when) =>
    during(t, [when - 0.2, when - 0.1, when - 0.1, when]),
  );
  const steps = (beat: number): Stepped | null => {
    const at = beat * TAP_EVERY;
    if (at < 4.4) return walking(beat);
    return at > gives + 31.5 ? throws.step(beat) : null;
  };
  // A toe that will not keep still, while it waits to be asked again.
  const fidgets =
    during(t, [7, 8, gives - 1, gives]) * Math.max(0, Math.sin(t * 5.5));
  const floor = feetOn(
    {
      u: lerp(SHUT.u, 0.5, round),
      v: lerp(lerp(0.55, SHUT.inside, inside), lerp(0.6, 0.36, round), out),
      yaw: yawBetween(
        yawBetween(TO_STALL, TO_DOOR, turned),
        TO_STALL,
        smoothstep(gives + 29, gives + 31, t),
      ),
    },
    { dip: 118 * ducks },
  );
  const seat = [SHUT.u, SHUT.high, SHUT.seat] as const;
  const landing = [SHUT.u, 0, SHUT.inside] as const;
  const perched = (): Feet =>
    offPan > 0
      ? leapt(floor, [seat, landing], offPan, 0.03)
      : leapt(floor, [landing, seat], onPan, 0.03);
  const feet = moved(offPan >= 1 || onPan <= 0 ? floor : perched(), {
    ...dancing(steps, t),
    rightUp: (dancing(steps, t).rightUp ?? 0) + 20 * answered + 12 * fidgets,
  });

  const pounding = summed(pounds, (when) =>
    during(t, [when - 0.17, when - 0.02, when, when + 0.16]),
  );
  const asks = during(t, [12, 14, gives - 1, gives + 1]);
  const looks = during(t, [gives + 3, gives + 6, gives + 9, gives + 12]);
  const shrugs = during(t, [
    gives + 13,
    gives + 13.6,
    gives + 14.6,
    gives + 15.4,
  ]);
  const leaves = smoothstep(gives + 15.5, gives + 20, t);
  const starts = during(t, [
    gives + 31.5,
    gives + 31.7,
    gives + 31.8,
    gives + 32.6,
  ]);
  const body = moved(
    bodyOn(
      {
        u: lerp(lerp(0.5, SHUT.u + ASIDE, smoothstep(6, 12, t)), 0.56, leaves),
        v: lerp(lerp(0.42, 0.535, smoothstep(6, 12, t)), 0.5, leaves),
        yaw: yawBetween(
          TO_STALL,
          TO_DOOR + 0.4,
          smoothstep(gives + 16, gives + 20, t),
        ),
      },
      {
        ...swaying(t),
        reach: 0.95 * asks + 0.26 * pounding,
        rightSleeve: -0.7 + 0.1 * asks + 0.75 * shrugs + 0.8 * starts,
        leftSleeve: 0.1 * asks + 0.6 * shrugs + 0.6 * starts,
        bow: 0.4 * looks,
        nod: 0.55 * looks - 0.25 * starts,
        crumple: 0.2 * looks + 0.05 * shrugs,
        up: 0.02 * starts,
      },
    ),
    dancing(steps, t, isDone ? 0.7 : 0),
  );
  const door = [SHUT.u, 0.2, SHUT.v] as const;
  const struck: Struck[] = [
    ...taps(steps, t, feet),
    ...pounds.map((landsAt) => ({
      landsAt,
      cue: 'thud' as const,
      loudness: 0.4,
      source: door,
    })),
    ...answers.map((landsAt) => ({
      landsAt,
      cue: 'knock' as const,
      loudness: 0.45,
      source: floorOf(feet),
    })),
  ];
  return { body, feet, struck };
};

/** Where on the sheet the feet land on it: the open end of its raised sleeve, and the top of its bag. */
const LANDINGS = { sleeve: [900, 572], bag: [402, 664] } as const;

/** As it was drawn: the big one stands with a sleeve flung up, and the feet dance over its head. */
export const overhead: Number = ({ sec: t, outOf: lasts, throws }) => {
  // Each leap ends on a beat.
  const down = lasts - 11 * TAP_EVERY - 1;
  const steps = (beat: number): Stepped | null => {
    const at = beat * TAP_EVERY;
    return at > 5.5 && at < down - 1 ? throws.step(beat) : null;
  };
  const posed = during(t, [0, 2, lasts - 2.5, lasts]);
  const beaten =
    Math.sin((Math.PI * t) / TAP_EVERY) ** 2 *
    during(t, [5, 7, down - 2, down]);
  const body = bodyOn(
    {
      u: 0.5,
      v: 0.4,
      yaw: TO_DOOR + 0.75 * Math.sin(Math.max(0, t - 6) * 0.13) * posed,
    },
    {
      rightSleeve: -0.55 * (1 - posed) + 0.1 * beaten * posed,
      leftSleeve: 0.12 * beaten,
      crumple: 0.018 * beaten,
    },
  );
  const from = [0.36, 0, 0.3] as const;
  const sleeve = onBody(body, LANDINGS.sleeve);
  const bag = onBody(body, LANDINGS.bag);
  const ground = feetOn({ ...pick(body, 'yaw'), u: from[0], v: from[2] });
  const [first, second, last] = [
    clamp01((t - 9 * TAP_EVERY) / 0.9 + 1),
    clamp01((t - 12 * TAP_EVERY) / 0.8 + 1),
    clamp01(t - down),
  ];
  const at =
    last > 0
      ? leapt(ground, [bag, from], last, 0.012)
      : second > 0
        ? leapt(ground, [sleeve, bag], second, 0.012)
        : leapt(ground, [from, sleeve], first, 0.02);
  const feet = moved(at, dancing(steps, t));
  const struck = [
    ...taps(steps, t, feet, 0.22).map((tap) => ({
      ...tap,
      cue: 'pop' as const,
    })),
    { landsAt: down + 1, cue: 'knock' as const, loudness: LOUD, source: from },
  ];
  return { body, feet, struck };
};

/** The rim of the basin the feet watch from, sat on it. */
const RIM = [0.098, 0.176, 0.443] as const;
/** That rim, looked at from the wall it is on. */
export const BASIN_RIM = { u: RIM[0], v: RIM[2], yaw: 0 };

/** When it begins to try before the mirrors, how long it takes over one turn, and how far into that it falls, if it does. */
const TRIES_FROM = 9 * TAP_EVERY;
export const TURN_TAKES = 40;
const TRY = TURN_TAKES * TAP_EVERY;
const FALLS_AT = 26 * TAP_EVERY;

/** At the mirrors: it practises alone, and the feet sit on a basin with their legs hanging and watch. */
export const mirrors: Number = ({
  sec: t,
  outOf: lasts,
  throws,
  nightSpent: gone,
}) => {
  const down = lasts - 4;
  const [up, off] = [clamp01((t - 2) / 0.9), clamp01((t - down) / 0.9)];
  const sat = during(t, [2.3, 3.2, down - 0.2, down + 0.5]);
  const ground = [0.2, 0, 0.48] as const;
  const seat = feetOn({ u: ground[0], v: ground[2], yaw: 0 });
  const nth = Math.floor((t - TRIES_FROM) / TRY);
  const into = t - TRIES_FROM - nth * TRY;
  const isTrying = t > TRIES_FROM && (nth + 1) * TRY + TRIES_FROM < down;
  const now = isTrying ? into : 0;
  const falls = throws.share(20 + nth) < lerp(0.75, 0.25, gone);
  /** A foot out to the side and in, the one and then the other, a bend, and round. */
  const [one, other] = [
    during(now, [0.5, 2, 2.6, 4]),
    during(now, [4, 5.5, 6.1, 7.5]),
  ];
  const bends = during(now, [7.5, 8.7, 8.8, 9.6]);
  const spun = smoothstep(9, 11.4, now);
  const topples = falls ? during(now, [11, 11.6, 12, 14]) : 0;
  const proud = falls ? 0 : during(now, [11.4, 12.2, 14.5, 16]);
  const claps = falls ? 0 : during(now, [11.8, 12, 14.4, 14.8]);
  const kicks = Math.sin(t * 2.2) * 16;
  const clapped = Math.sin((Math.PI * t) / (TAP_EVERY / 2)) * 26 * claps;
  const sitting = {
    leftAhead: 74 + kicks + clapped,
    leftUp: -92,
    rightAhead: 74 - kicks - clapped,
    rightUp: -92,
  };
  const feet = moved(
    {
      ...(off > 0
        ? leapt(seat, [RIM, ground], off, 0.03)
        : leapt(seat, [ground, RIM], up, 0.04)),
      sit: sat,
    },
    Object.fromEntries(
      Object.entries(sitting).map(([limb, by]) => [limb, by * sat]),
    ),
  );
  const body = bodyOn(
    { u: 0.3, v: 0.3, yaw: Math.PI + 2 * Math.PI * spun },
    {
      lean: 0.06 * (other - one) + 0.24 * topples,
      bow: 0.1 * topples,
      crumple: 0.16 * bends + 0.25 * topples,
      leftSleeve: 0.45 * one + 0.4 * Math.sin(Math.PI * spun) - 0.4 * topples,
      rightSleeve:
        -0.55 + 0.6 * other + 0.5 * Math.sin(Math.PI * spun) + 0.85 * proud,
      nod: 0.4 * topples - 0.12 * proud,
      leftAside: 170 * one,
      leftUp: 46 * one,
      rightAside: 170 * other,
      rightUp: 46 * other + 60 * Math.sin(Math.PI * spun),
      rightAhead: 60 * Math.sin(Math.PI * spun),
    },
  );
  const beat = Math.floor(t / (TAP_EVERY / 2));
  const struck: Struck[] = [
    ...(claps > 0.5
      ? [beat, beat - 1].map((n) => ({
          landsAt: (n * TAP_EVERY) / 2,
          cue: 'knock' as const,
          loudness: 0.25,
          source: RIM,
        }))
      : []),
    ...(isTrying && falls
      ? [
          {
            landsAt: TRIES_FROM + nth * TRY + FALLS_AT,
            cue: 'rustle' as const,
            loudness: 0.6,
            source: floorOf(body),
          },
        ]
      : []),
  ];
  return { body, feet, struck };
};
