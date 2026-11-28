import {
  at,
  ellipse,
  type Figure,
  ink,
  path,
  type Pen,
  type Place,
  type Point,
} from '@/clip/shared/ink';
import { bunny } from '@/clip/entities/bunny';
import { alphabetBlock, cardboardSun } from '@/clip/entities/meadow';

import { CLOSE_UP_PALETTE } from './palette-close-up';

// A capsule is drawn in its own units: 100 long, 38 thick, centred, as two
// halves meeting at the middle.
const CAPSULE_HALF = path('M 0,-19 L -31,-19 C -56,-19 -56,19 -31,19 L 0,19 Z');
const CAPSULE_SHINE = path('M -36,-9 L -12,-9');
const TABLET = ellipse([0, 0], 24, 22);
const SCORE = path('M -15,1 C -6,3 6,3 15,1');

function capsule(pen: Pen, seed: number): void {
  ink(pen, CAPSULE_HALF, {
    fill: CLOSE_UP_PALETTE.capsuleCap,
    width: 5,
    seed,
  });
  at(pen, { flip: true }, () => {
    ink(pen, CAPSULE_HALF, {
      fill: CLOSE_UP_PALETTE.capsule,
      width: 5,
      seed: seed + 1,
    });
  });
  ink(pen, CAPSULE_SHINE, {
    stroke: CLOSE_UP_PALETTE.capsule,
    width: 5,
    alpha: 0.7,
    seed: seed + 2,
  });
}

function tablet(pen: Pen, seed: number): void {
  ink(pen, TABLET, { fill: CLOSE_UP_PALETTE.tablet, width: 5, seed });
  ink(pen, SCORE, { width: 3, seed: seed + 1 });
}

// Where each pill of a handful lies, in the handful's units, and how it is turned.
const HANDFUL: ReadonlyArray<{
  lies: Point;
  rot: number;
  kind: 'cap' | 'tab';
}> = [
  { lies: [-20, -10], rot: -28, kind: 'cap' },
  { lies: [48, 30], rot: 0, kind: 'tab' },
  { lies: [-48, 42], rot: 0, kind: 'tab' },
  { lies: [20, -58], rot: 64, kind: 'cap' },
  { lies: [70, -34], rot: 0, kind: 'tab' },
];

/**
 * A handful of pills, the first `count` of five: capsules red and white,
 * scored chalk tablets. Its place is the handful's middle; at scale 1 it is
 * about 200 across.
 */
function pills(pen: Pen, handful: Figure & { count: number }): void {
  const { count, seed = 0, ...place } = handful;
  at(pen, place, () => {
    for (const [n, { lies, rot, kind }] of HANDFUL.slice(0, count).entries()) {
      const [x, y] = lies;
      at(pen, { x, y, rot }, () => {
        if (kind === 'cap') capsule(pen, seed + n * 3);
        else tablet(pen, seed + n * 3);
      });
    }
  });
}

/** The clip's metaphors, as one lands in a corner of the close-up. */
const EMBLEMS = [
  'sun',
  'grin',
  'pills',
  'handful',
  'bunny',
  'nearBunny',
  'abc',
  'hor',
] as const;
export type Emblem = (typeof EMBLEMS)[number];

const CORNERS = ['topLeft', 'topRight', 'bottomLeft', 'bottomRight'] as const;
export type Corner = (typeof CORNERS)[number];

/** Each corner's middle on the stage. */
export const CORNER_AT: Record<Corner, Point> = {
  topLeft: [160, 150],
  topRight: [1120, 150],
  bottomLeft: [160, 585],
  bottomRight: [1120, 585],
};

/** A row of blocks spelling `letters`, each tipped a little its own way. */
function blocks(pen: Pen, row: readonly string[], seed: number): void {
  for (const [n, letter] of row.entries()) {
    alphabetBlock(pen, {
      letter,
      x: (n - (row.length - 1) / 2) * 118,
      y: 50,
      rot: (n - 1) * 5,
      colouring: n,
      seed: seed + n,
    });
  }
}

const DRAW: Record<Emblem, (pen: Pen, seed: number) => void> = {
  sun: (pen, seed) => {
    cardboardSun(pen, { smile: 0.55, bob: 0, seed });
  },
  grin: (pen, seed) => {
    cardboardSun(pen, { smile: 1, bob: 0, gaze: [0.6, 0.5], seed });
  },
  pills: (pen, seed) => {
    pills(pen, { count: 2, seed });
  },
  handful: (pen, seed) => {
    pills(pen, { count: 5, seed });
  },
  // A bunny is its head and ears risen over the bottom edge, its body below.
  bunny: (pen, seed) => {
    bunny(pen, { y: 90, nearness: 0.15, bunnyScale: 1, swaying: 0, seed });
  },
  nearBunny: (pen, seed) => {
    bunny(pen, { y: 70, nearness: 0.45, bunnyScale: 1, swaying: 0, seed });
  },
  abc: (pen, seed) => {
    blocks(pen, ['А', 'Б', 'В'], seed);
  },
  hor: (pen, seed) => {
    blocks(pen, ['Х', 'О', 'Р'], seed);
  },
};

// How big each emblem stands in its corner, against its own drawing.
const SIZE: Record<Emblem, number> = {
  sun: 1.2,
  grin: 1.45,
  pills: 1,
  handful: 1.15,
  bunny: 0.5,
  nearBunny: 0.72,
  abc: 0.66,
  hor: 0.66,
};

/**
 * `emblem` in `corner`, `landing` 1 as it lands and settling to 0: it comes
 * in oversized and tipped toward the face, and sits still once down.
 */
export function emblemIn(
  pen: Pen,
  emblem: Emblem,
  corner: Corner,
  landing: number,
  seed: number,
): void {
  const [x, y] = CORNER_AT[corner];
  const inward = corner.endsWith('Left') ? 1 : -1;
  const place: Place = {
    x,
    y,
    scale: SIZE[emblem] * (1 + 0.4 * landing),
    rot: inward * 14 * landing,
  };
  at(pen, place, () => {
    DRAW[emblem](pen, seed);
  });
}
