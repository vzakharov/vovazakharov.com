import { at, ink, INK_PALETTE, type Pen, polygon } from '@/clip/shared/ink';
import { widthOf, writePlain } from '@/clip/shared/lettering';
import { bunny } from '@/clip/entities/bunny';
import {
  alphabetBlock,
  cardboardSun,
  cloud,
  rollingHills,
} from '@/clip/entities/meadow';

import { PARTY_PALETTE } from './palette-meadow-party';

/** The cover's square, in its own units. */
export const COVER_SIDE = 1000;

// The title in blocks along the foot, its «!» the cover's own: the clip's
// meadow spells ХОРОШО.
const TITLE = ['Х', 'О', 'Р', 'О', 'Ш', 'О', '!'] as const;
const BLOCK_SCALE = 0.9;
const BLOCK_PITCH = 122;
// The blocks stand on an arch, as the clip's meadow tosses them: its ends'
// floor, how far its middle rises, and how far its outer blocks tip away.
const BLOCK_FLOOR = 950;
const ARCH_RISE = 70;
const ARCH_TIP = 16;
// Each block's slip off the arch, so it reads as tossed rather than ruled:
// along it, up off it, and its tip.
const SLIP_X = [-8, 6, -4, 9, -3, 7, -6] as const;
const SLIP_Y = [4, -12, 9, -6, 13, -9, 6] as const;
const SLIP_TIP = [-6, 5, -4, 7, -8, 3, -2] as const;

// The three bunnies standing over the blocks, right of the sun and in its
// gaze: x, y as the bunny places it, its size and its arms.
const BUNNIES = [
  [400, 520, 0.52, 'down'],
  [590, 440, 0.58, 'up'],
  [785, 470, 0.54, 'up'],
] as const;
const SUN = { x: 190, y: 180 } as const;

// «грёбаный бал» in small letters, top right over the big cloud, and the
// clouds: the big one under it, the small one left, between it and the sun.
const BYLINE = { x: 815, y: 68, letterHeight: 30 } as const;
const CLOUDS = [
  { x: 820, y: 200, scale: 0.95, drift: 0, seed: 3 },
  { x: 480, y: 95, scale: 0.6, drift: 0, seed: 4 },
] as const;

// The explicit-content plate, small on the grass left of the bunnies and
// tilted up its hill's slope: where its middle is, its tilt and size, its
// lines' cap heights, and the space between.
const PLATE = { x: 165, y: 700, rot: -12, scale: 0.85 } as const;
const PLATE_SMALL = 10;
const PLATE_BIG = 14;
const PLATE_GAP = 5;

const box = (left: number, top: number, right: number, bottom: number) =>
  polygon([
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ]);

/**
 * «ВНИМАНИЕ / НЕНОРМАТИВНАЯ / ЛЕКСИКА» on an ink plate, the middle word on a
 * bone band, all in the clip's marker hand: a warning label as the meadow
 * would draw one.
 */
function explicitPlate(pen: Pen): void {
  const small = { letterHeight: PLATE_SMALL, alignment: 'center' } as const;
  const big = { letterHeight: PLATE_BIG, alignment: 'center' } as const;
  const width = widthOf('НЕНОРМАТИВНАЯ', big) + 4 * PLATE_GAP;
  const bandTop = 2 * PLATE_GAP + PLATE_SMALL;
  const bandBottom = bandTop + 2 * PLATE_GAP + PLATE_BIG;
  const height = bandBottom + 2 * PLATE_GAP + PLATE_SMALL;
  const hand = { jitter: 0.15, weight: 0.14, seed: 70 } as const;
  at(pen, PLATE, () => {
    at(pen, { x: -width / 2, y: -height / 2 }, () => {
      ink(pen, box(0, 0, width, height), {
        fill: INK_PALETTE.ink,
        width: 3,
        wobble: 0.8,
        seed: 70,
      });
      ink(pen, box(PLATE_GAP, bandTop, width - PLATE_GAP, bandBottom), {
        fill: INK_PALETTE.bone,
        stroke: null,
        wobble: 0.6,
        seed: 71,
      });
      const middle = width / 2;
      writePlain(pen, 'ВНИМАНИЕ', {
        ...small,
        ...hand,
        x: middle,
        y: PLATE_GAP,
        color: INK_PALETTE.bone,
      });
      writePlain(pen, 'НЕНОРМАТИВНАЯ', {
        ...big,
        ...hand,
        x: middle,
        y: bandTop + PLATE_GAP,
        color: INK_PALETTE.ink,
      });
      writePlain(pen, 'ЛЕКСИКА', {
        ...small,
        ...hand,
        x: middle,
        y: bandBottom + PLATE_GAP,
        color: INK_PALETTE.bone,
      });
    });
  });
}

/**
 * The single's cover: the chorus meadow without its band or confetti, the
 * sun and three bunnies over the title spelled in alphabet blocks, grinning
 * a little wider than a meadow should, and the song's explicit-content plate.
 */
export function meadowCover(pen: Pen): void {
  const { ctx } = pen;
  ctx.fillStyle = PARTY_PALETTE.sky;
  ctx.fillRect(0, 0, COVER_SIDE, COVER_SIDE);
  for (const puff of CLOUDS) cloud(pen, puff);
  cardboardSun(pen, {
    ...SUN,
    scale: 1.45,
    smile: 1.3,
    bob: 0,
    gaze: [0.75, 0.65],
    seed: 11,
  });
  writePlain(pen, 'грёбаный бал', {
    ...BYLINE,
    alignment: 'center',
    jitter: 0.3,
    weight: 0.13,
    color: INK_PALETTE.ink,
    seed: 12,
  });
  rollingHills(pen, { x: -120, y: 420, width: 1240, height: 640, seed: 5 });
  explicitPlate(pen);
  for (const [n, [x, y, size, arms]] of BUNNIES.entries()) {
    bunny(pen, {
      x,
      y,
      bunnyScale: size,
      grin: 0.6,
      eyes: 'button',
      arms,
      swaying: 0,
      seed: 40 + n,
    });
  }
  const left = (COVER_SIDE - BLOCK_PITCH * (TITLE.length - 1)) / 2;
  for (const [n, letter] of TITLE.entries()) {
    // Where along the arch, -1 at its left foot to 1 at its right.
    const along = (2 * n) / (TITLE.length - 1) - 1;
    const place = {
      x: left + n * BLOCK_PITCH + (SLIP_X[n] ?? 0),
      y:
        BLOCK_FLOOR -
        ARCH_RISE * Math.cos((along * Math.PI) / 2) -
        (SLIP_Y[n] ?? 0),
      rot: ARCH_TIP * along + (SLIP_TIP[n] ?? 0),
    };
    at(pen, place, () => {
      alphabetBlock(pen, {
        letter,
        x: 0,
        y: 0,
        scale: BLOCK_SCALE,
        colouring: n,
        seed: 60 + n,
      });
    });
  }
}
