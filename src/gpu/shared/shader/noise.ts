import { hashOf, unitOf } from './hash32';

type Point = readonly [x: number, y: number];

/** 0 to 1 as `t` goes, with no kink at either end. */
const eased = (t: number): number => t * t * (3 - 2 * t);

/** The WGSL `valueNoise` in TypeScript: smooth noise in [0, 1), one lattice cell per unit of `p`. */
function valueNoise([x, y]: Point, salt: number): number {
  const [column, row] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [eased(x - column), eased(y - row)];
  const corner = (east: number, south: number): number =>
    unitOf(
      hashOf(hashOf((column + east) >>> 0, (row + south) >>> 0), salt >>> 0),
    );
  const across = (south: number): number =>
    corner(0, south) + (corner(1, south) - corner(0, south)) * u;
  return across(0) + (across(1) - across(0)) * v;
}

/**
 * The WGSL `fbm` in TypeScript, for what is told off the screen of a pattern
 * drawn on it: a sound where the eye sees a puddle.
 */
export function fbm([x, y]: Point, salt: number, octaves: number): number {
  let sum = 0;
  let weight = 0.5;
  for (let octave = 0; octave < octaves; octave += 1) {
    const finer = 2 ** octave;
    sum += weight * valueNoise([x * finer, y * finer], salt + octave);
    weight /= 2;
  }
  return sum / (1 - 2 * weight);
}
