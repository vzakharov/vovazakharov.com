import {
  dot,
  minus,
  plus,
  type Quad,
  type Room,
  times,
  type Vec3,
} from '@/cube/entities/world';

import { type Joints, SKULL } from '../../figure';
import { type Made, panel } from '../../solid';

const VOID: Made = { stuff: 'fabric', tint: 0x01_01_01 };
/** The eyes and teeth give off a little light: in a dark room they are all there is. */
const EYE: Made = { stuff: 'flame', tint: 0xce_ca_bc };
const TOOTH: Made = { stuff: 'flame', tint: 0x98_8c_70 };
/** What still burns at the back of the mouth. */
const EMBER: Made = { stuff: 'flame', tint: 0x7a_24_04 };

/**
 * A place on the head's skin, in halves of its sides from the middle of the
 * face: `right` past 1 either way goes on round the corner, and `out` stands
 * that far off the skin.
 */
type Spot = readonly [right: number, up: number, out?: number];
type Four = readonly [Spot, Spot, Spot, Spot];

/** Keeps the first layer drawn on the skin clear of it, in halves. */
const CLEAR = 0.03;

/** What draws on the head's skin, and what it has drawn. */
function skinOf(room: Room, { skull, stature }: Joints) {
  const quads: Quad[] = [];
  const half = stature / 2;
  const at = ([right, up, out = 0]: Spot): Vec3 => {
    const proud = 1 + CLEAR + out;
    const past = Math.abs(right) - 1;
    const [ahead, aside] =
      past > 0 ? [1 - past, Math.sign(right) * proud] : [proud, right];
    const local: Vec3 = [
      SKULL.deep * ahead,
      SKULL.tall * up,
      SKULL.wide * aside,
    ];
    return plus(skull.middle, times(skull.turn(local), half));
  };
  /** The face through `spots`, whichever way round, seen from `outward` of it. */
  const flat = ([a, b, c, d]: Four, made: Made, outward: Vec3) => {
    const seen = panel(room, [at(a), at(b), at(c), at(d)], made);
    quads.push(
      dot(seen.normal, outward) >= 0
        ? seen
        : panel(room, [at(d), at(c), at(b), at(a)], made),
    );
  };
  /** The way off the skin at `right`. */
  const off = (right: number): Vec3 => minus(at([right, 0, 1]), at([right, 0]));
  return {
    quads,
    flat,
    off,
    round: ([right, up]: Spot, size: number, out: number, made: Made) => {
      const rim = (step: number): Spot => {
        const turn = (Math.PI * (step + 0.5)) / 4;
        return [right + size * Math.cos(turn), up + size * Math.sin(turn), out];
      };
      for (let step = 0; step < 8; step += 2) {
        flat(
          [[right, up, out], rim(step), rim(step + 1), rim(step + 2)],
          made,
          off(right),
        );
      }
    },
  };
}

const EYES = { apart: 0.47, up: 0.36 } as const;

/**
 * Two lidless eyes, `open` of 0 to 1. Their pupils twitch by `twitch`, one
 * the other way.
 */
function eyes(
  { round }: ReturnType<typeof skinOf>,
  open: number,
  twitch: number,
): void {
  for (const side of [-1, 1]) {
    const right = side * EYES.apart;
    round([right, EYES.up], 0.33 * open, 0, VOID);
    round([right, EYES.up], 0.235 * open, 0.02, EYE);
    round(
      [right - side * 0.03 + 0.02 * side * twitch, EYES.up - 0.015],
      0.05 * open,
      0.04,
      VOID,
    );
  }
}

/**
 * Where the teeth's edges are along the skin, the corners of the head among
 * them: seven teeth across the face and two round each side of it.
 */
const TOOTH_EDGES = [
  -1.62, -1.32, -1, -0.71, -0.43, -0.14, 0.14, 0.43, 0.71, 1, 1.32, 1.62,
] as const;
/** The gap between two teeth, and how high one stands from its gum. */
const TEETH = { gap: 0.022, high: 0.23 } as const;
/** How far round the head's corners the mouth goes, and how far down it hangs open. */
const MOUTH = { reach: 1.62, middle: -0.4, half: 0.5 } as const;

/** Half the height of the hole at the back of the mouth, `right` of its middle. */
const throatAt = (right: number): number =>
  0.22 * Math.sqrt(Math.max(0, 1 - (right / 0.71) ** 2));

/**
 * A mouth torn open across the head, `gapes` of the way, 0 to 1. Its lips part
 * on the dark before a tooth shows and its corners hang: a row of teeth shut
 * on each other, or a corner drawn up, is a smile.
 */
function maw({ flat, off }: ReturnType<typeof skinOf>, gapes: number): void {
  const { reach, middle, half } = MOUTH;
  /** Half the mouth's height at `right`, and its middle there. */
  const halfAt = (right: number) =>
    Math.sqrt(Math.max(0, 1 - (right / reach) ** 2)) * half * gapes;
  const middleAt = (right: number) => middle - 0.05 * right * right;
  for (const [tooth, to] of TOOTH_EDGES.slice(1).entries()) {
    const from = TOOTH_EDGES[tooth] ?? to;
    const outward = off((from + to) / 2);
    const row = (high: number, out: number): Four => [
      [from, middleAt(from) + high * halfAt(from), out],
      [to, middleAt(to) + high * halfAt(to), out],
      [to, middleAt(to) - high * halfAt(to), out],
      [from, middleAt(from) - high * halfAt(from), out],
    ];
    flat(row(1.14, 0), VOID, outward);
    flat(row(0.45 * gapes, 0.015), EMBER, outward);
    if (throatAt(from) + throatAt(to) > 0) {
      flat(
        [
          [from, middleAt(from) + throatAt(from) * gapes ** 2, 0.025],
          [to, middleAt(to) + throatAt(to) * gapes ** 2, 0.025],
          [to, middleAt(to) - throatAt(to) * gapes ** 2, 0.025],
          [from, middleAt(from) - throatAt(from) * gapes ** 2, 0.025],
        ],
        VOID,
        outward,
      );
    }
    const [l, r] = [from + TEETH.gap, to - TEETH.gap];
    const uneven = 0.03 * Math.sin(12.9 * tooth);
    for (const jaw of [1, -1]) {
      const gum = (right: number) => middleAt(right) + jaw * halfAt(right);
      const bite = (right: number, slip: number) =>
        gum(right) -
        jaw *
          gapes *
          Math.min(TEETH.high + uneven + slip, 0.55 * halfAt(right));
      // Bitten edge proud of the gum, so each catches the light on its own.
      flat(
        [
          [l, gum(l), 0.03],
          [r, gum(r), 0.03],
          [r - 0.02, bite(r, 0), 0.1],
          [l + 0.02, bite(l, 0.02 * jaw), 0.1],
        ],
        TOOTH,
        outward,
      );
    }
  }
}

/** The middle of the open mouth on the head, in halves of the head's height. */
export const MOUTH_UP = MOUTH.middle;

/** How far the face has come, each 0 to 1: the eyes open, then the mouth. */
export type Bared = { eyes: number; gapes: number };

/** The face that comes on a head that had none; `twitch` is -1 to 1. */
export function bared(
  room: Room,
  joints: Joints,
  come: Bared,
  twitch: number,
): Quad[] {
  const skin = skinOf(room, joints);
  if (come.eyes > 0) eyes(skin, come.eyes, twitch);
  if (come.gapes > 0) maw(skin, come.gapes);
  return skin.quads;
}
