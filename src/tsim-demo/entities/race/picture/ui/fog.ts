import { clamp, lerp, smooth } from '@/scene/shared/lib/ease';

import { pathHash, roll, type Rolled, rollWith } from '@/dice/shared/roll';

import type { Race } from '../../rulebook';

const ACROSS = 256;
const DOWN = 128;

/** The fog is the same in every race, so it has a number of its own. */
const FOG = '7';
const KNOTS = roll.over(
  roll.key({ across: roll.int, knot: roll.int }),
  roll.uniform(0, 1),
);

/** One grid of noise, `across` by `down` cells and as strong as `share`, whose left and right edges meet. */
function noise(
  across: number,
  down: number,
  share: number,
  rolled: Rolled<typeof KNOTS>,
) {
  const knots = Array.from({ length: across * (down + 1) }, (_, i) =>
    rolled.at({ across, knot: i }),
  );
  const knot = (i: number, j: number) => knots[(i % across) + j * across] ?? 0;
  return (x: number, y: number) => {
    const i = Math.floor(x * across);
    const j = Math.floor(y * down);
    const u = smooth(x * across - i);
    const top = lerp(knot(i, j), knot(i + 1, j), u);
    const bottom = lerp(knot(i, j + 1), knot(i + 1, j + 1), u);
    return share * lerp(top, bottom, smooth(y * down - j));
  };
}

/** Draws a bank of fog in `ink`, a six-digit hex colour, which can be laid end to end with itself. */
export function fogBank(ink: string): HTMLCanvasElement {
  const bank = document.createElement('canvas');
  bank.width = ACROSS;
  bank.height = DOWN;
  const brush = bank.getContext('2d');
  if (!brush) throw new Error('This browser has no 2D canvas');
  const rolled = rollWith(KNOTS, pathHash(FOG));
  const layers = [
    noise(4, 3, 0.5, rolled),
    noise(8, 6, 0.3, rolled),
    noise(16, 12, 0.2, rolled),
  ];
  const [red, green, blue] = [1, 3, 5].map((at) =>
    Number.parseInt(ink.slice(at, at + 2), 16),
  );
  const image = brush.createImageData(ACROSS, DOWN);
  for (let y = 0; y < DOWN; y += 1) {
    for (let x = 0; x < ACROSS; x += 1) {
      const thick = layers.reduce(
        (sum, layer) => sum + layer(x / ACROSS, y / DOWN),
        0,
      );
      image.data.set(
        [red ?? 0, green ?? 0, blue ?? 0, clamp((thick - 0.34) * 330, 0, 150)],
        (y * ACROSS + x) * 4,
      );
    }
  }
  brush.putImageData(image, 0, 0);
  return bank;
}

/** A layer of fog: how fast it passes, as a share of the track's speed, how many pictures long it is, and how strong. */
type Bank = { passing: number; long: number; density: number };

/** Lays fog over the picture. */
export function layFog(
  brush: CanvasRenderingContext2D,
  { view, ridden }: Race,
  bank: HTMLCanvasElement,
  { passing, long, density }: Bank,
) {
  const length = Math.round(Math.max(view.across, 800) * long);
  const past = (((ridden * passing) % length) + length) % length;
  brush.globalAlpha = density;
  for (let x = -Math.round(past); x < view.across; x += length) {
    brush.drawImage(bank, x, 0, length, view.fullHeight);
  }
  brush.globalAlpha = 1;
}
