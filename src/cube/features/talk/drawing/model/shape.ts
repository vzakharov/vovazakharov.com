import type { TALK, Written } from '@/cube/shared/backend-protocol';

import { REST, type Sign, signOf, type Wave } from '../../signs';
import type { Spot } from './page';

/** A sign's em, in heads, where the line is written full size. */
export const EM = 0.285;

/**
 * What a sign is drawn as on a line lying straight: each point its way along
 * from where the sign begins, in heads, and its height over the line, in ems.
 */
export type Shape = {
  strokes: ReadonlyArray<readonly Spot[]>;
  /** Dots by themselves, which breath is made of. */
  specks: readonly Spot[];
  thick: number;
};

/** How large a sign is drawn by how loud it is, and how thick, in ems. */
const LOUD = [
  { size: 0.72, thick: 0.05 },
  { size: 0.88, thick: 0.065 },
  { size: 1.08, thick: 0.09 },
] as const satisfies { length: (typeof TALK)['louds'] };

/** How far up one step of a voice's height moves a sign, in ems. */
const STEP = 0.02;

/** Heads along the line from one point of a curve to the next. */
const FINE = 0.012;

/** Anything shorter than this, in heads, is not there to be seen. */
const LEAST = 0.025;

const INKLESS: Shape = { strokes: [], specks: [], thick: 0 };

/** How a mouth's lips part from its corner on, by how far on it is, 0 to 1. */
const PARTS = {
  round: (x: number) => Math.sqrt(1 - (1 - x) ** 2),
  blunt: (x: number) => (1 - (1 - x) ** 2) ** 0.72,
  sharp: (x: number) => 1 - (1 - x) ** 2,
} as const;

/** No mouth is wider open than leaves the next turn of the line room, in ems. */
const WIDEST = 0.26;

/** How finely a mouth's corner is drawn. */
const CORNER = Array.from(
  { length: 17 },
  (_, i) => 1 - Math.cos((i / 16) * (Math.PI / 2)),
);

/** What of the line a sign takes: from where to where, how high it sits and how large it is. */
type Room = { from: number; to: number; up: number; size: number };

/** A mouth held as long as its sound: only a round one grows into a tube. */
function mouthed(
  { corner, lips, parted }: Extract<Sign, { kind: 'mouth' }>,
  { from, to, up, size }: Room,
): Spot[] {
  const long = to - from;
  const reach = Math.min(
    long / 2,
    Math.max(lips * size * EM, corner === 'round' ? 0 : long * 0.36),
  );
  const tall = Math.min(WIDEST, parted * size);
  const part = PARTS[corner];
  const held = Math.max(0, Math.floor((long - 2 * reach) / FINE));
  const lip = (side: 1 | -1): Spot[] => [
    ...CORNER.map((x): Spot => [from + reach * x, up + side * tall * part(x)]),
    ...Array.from(
      { length: held },
      (_, i): Spot => [from + reach + (i + 1) * FINE, up + side * tall],
    ),
    ...CORNER.toReversed().map(
      (x): Spot => [to - reach * x, up + side * tall * part(x)],
    ),
  ];
  return [...lip(1), ...lip(-1).toReversed()];
}

/** A line whose height at each place is `heightAt`, looked at every `step` heads. */
function curved(
  { from, to, up }: Room,
  step: number,
  heightAt: (along: number) => number,
): Spot[] {
  const long = to - from;
  const steps = Math.ceil(long / step);
  return Array.from({ length: steps + 1 }, (_, i): Spot => {
    const along = Math.min(long, i * step);
    return [from + along, up + heightAt(along)];
  });
}

/** Which side of the line the `i`th corner of a row of teeth is on. */
const toothAt = (i: number): number => (i % 2 === 0 ? -1 : 1);

/** Teeth of `wave`, each corner of them a point, so that they stay sharp. */
function jagged({ from, to, up, size }: Room, { wide, tall }: Wave): Spot[] {
  const half = (wide * EM) / 2;
  const long = to - from;
  const whole = Math.ceil(long / half);
  const rest = long / half - (whole - 1);
  return Array.from({ length: whole + 1 }, (_, i): Spot => {
    const at = i < whole ? toothAt(i) : toothAt(i - 1) * (1 - 2 * rest);
    return [Math.min(to, from + i * half), up + at * tall * size];
  });
}

/** Breath: specks over the line and under it by turns. */
function specked({ from, to, up, size }: Room): Spot[] {
  const count = Math.max(0, Math.ceil((to - from - FINE) / (3 * FINE)));
  return Array.from(
    { length: count },
    (_, i): Spot => [
      from + FINE + i * 3 * FINE,
      up + (i % 2 === 0 ? -0.1 : 0.1) * size,
    ],
  );
}

/** How far a buzz's teeth are lifted off the line, for its voice under them. */
const LIFTED = 0.06;

/**
 * `written` drawn `long` heads long. Lengthening it only adds at its end, but
 * for a mouth, whose far corner moves on.
 */
export function shapeOf(written: Written, long: number): Shape {
  const sign = signOf(written.sign);
  if (sign.kind === 'rest' || long < LEAST) return INKLESS;
  const { size, thick } = LOUD[written.loud] ?? LOUD[1];
  const drawn = thick * EM;
  const gap = Math.min(FINE, long * 0.15);
  const room = { from: gap, to: long - gap, up: written.high * STEP, size };
  if (sign.kind === 'mouth') {
    const isShut = sign.corner !== 'round' && sign.open < 0.1;
    return {
      strokes: [mouthed(sign, room)],
      specks: [],
      thick: isShut ? drawn * 0.8 : drawn,
    };
  }
  const { kind, wave } = sign;
  if (wave === null) {
    return { strokes: [], specks: specked(room), thick: drawn };
  }
  if (kind === 'hum') {
    const turn = (2 * Math.PI) / (wave.wide * EM);
    const hum = curved(
      room,
      FINE / 2,
      (along) => wave.tall * size * Math.sin(along * turn),
    );
    return { strokes: [hum], specks: [], thick: drawn };
  }
  const isFine = wave.wide < 0.2;
  const isBuzz = kind === 'buzz';
  const lifted = { ...room, up: room.up + (isBuzz ? LIFTED : 0) };
  const teeth = jagged(lifted, wave);
  const voice = curved(
    room,
    FINE,
    (along) => -0.2 - 0.04 * Math.sin(along * 40),
  );
  return {
    strokes: isBuzz ? [teeth, voice] : [teeth],
    specks: [],
    thick: drawn * (isFine ? 0.55 : 0.85),
  };
}

/** How thick the trace of silence is, and the stroke a stop is struck with, in heads. */
const TRACE = 0.0145;
const STRUCK = 0.0165;

/** Silence `long` heads long: a flat trace, up to whatever is written next once that `isOver`. */
export function traceOf(long: number, isOver: boolean): Shape {
  const gap = Math.min(0.022, long * 0.2);
  const to = Math.max(gap, long - (isOver ? gap : 0));
  const steps = Math.ceil((to - gap) / FINE);
  const flat = Array.from(
    { length: steps + 1 },
    (_, i): Spot => [Math.min(to, gap + i * FINE), 0],
  );
  return { strokes: [flat], specks: [], thick: TRACE };
}

/** The upright stroke at the end of a stop `long` heads long. */
export function stopOf(long: number): Shape {
  const at = long - Math.min(0.022, long * 0.2);
  return {
    strokes: [
      [
        [at, -0.22],
        [at, 0.22],
      ],
    ],
    specks: [],
    thick: STRUCK,
  };
}

/** A hush this many frames long is a space between words, and a shorter one a mouth snapped shut. */
export const SPACED = 16;

/** Frames a stop takes at the least: a shorter one is a slip of the ear. */
const SNAPPED = 3;

/** Whether a rest of `frames` frames, now over, was a "p", a "t" or a "k". */
export const isStop = (frames: number): boolean =>
  frames >= SNAPPED && frames < SPACED;

export const isRest = ({ sign }: Written): boolean => sign === REST;
