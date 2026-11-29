import { at, INK_PALETTE, type Pen } from '@/clip/shared/ink';
import { writePlain } from '@/clip/shared/lettering';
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

// The three bunnies standing over the blocks, right of the sun and in its
// gaze: x, y as the bunny places it, its size and its arms.
const BUNNIES = [
  [400, 520, 0.52, 'down'],
  [590, 440, 0.58, 'up'],
  [785, 470, 0.54, 'up'],
] as const;
const SUN = { x: 190, y: 180 } as const;

// «грёбаный бал» in small letters, in the sky under the sun the bunnies left.
const BYLINE = { x: 190, y: 352, letterHeight: 30 } as const;

/**
 * The single's cover: the chorus meadow without its band or confetti, the
 * sun and three bunnies over the title spelled in alphabet blocks, grinning
 * a little wider than a meadow should.
 */
export function meadowCover(pen: Pen): void {
  const { ctx } = pen;
  ctx.fillStyle = PARTY_PALETTE.sky;
  ctx.fillRect(0, 0, COVER_SIDE, COVER_SIDE);
  cloud(pen, { x: 820, y: 200, scale: 0.95, drift: 0, seed: 3 });
  cloud(pen, { x: 640, y: 90, scale: 0.6, drift: 0, seed: 4 });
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
      x: left + n * BLOCK_PITCH,
      y: BLOCK_FLOOR - ARCH_RISE * Math.cos((along * Math.PI) / 2),
      rot: ARCH_TIP * along,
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
