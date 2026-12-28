import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hashOf, pointHash, unitOf } from '@/gpu/shared/shader';

import { CLOUDS_BAKE } from './clouds-bake.shader.generated';
import { CLOUDS_HEAPS } from './clouds-heaps.shader.generated';
import { CLOUDS_NUMBERS, NOISE_SIZES, SHAPE_SPREAD } from './clouds-numbers';

type Point = readonly [number, number, number];

/** The octaves `bakeCloudNoise` sums into r, g and b: first lattice, salt offset, folded. */
const CHANNELS = [
  { first: 4, salt: 0, folded: false },
  { first: 8, salt: 1000, folded: true },
  { first: 2, salt: 2000, folded: false },
] as const;

const constant = (listing: string, name: string): number => {
  const found = new RegExp(`const ${name} = ([0-9.]+)`).exec(listing)?.[1];
  assert.ok(found !== undefined, name);
  return Number(found);
};

const slopeOf = (cell: Point, lattice: number, salt: number): Point => {
  const wrap = (n: number) => ((n % lattice) + lattice) % lattice;
  const word = pointHash([wrap(cell[0]), wrap(cell[1]), wrap(cell[2])], salt);
  const v = [
    unitOf(word),
    unitOf(hashOf(word, 1)),
    unitOf(hashOf(word, 2)),
  ].map((unit) => unit * 2 - 1 + 1e-4);
  const length = Math.hypot(...v);
  return [(v[0] ?? 0) / length, (v[1] ?? 0) / length, (v[2] ?? 0) / length];
};

const fade = (f: number) => f * f * f * (f * (f * 6 - 15) + 10);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** `gradientNoise` of clouds-bake.wgsl. */
const gradientNoise = (p: Point, lattice: number, salt: number): number => {
  const cell: Point = [Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])];
  const f: Point = [p[0] - cell[0], p[1] - cell[1], p[2] - cell[2]];
  const corner = (ox: number, oy: number, oz: number): number => {
    const [sx, sy, sz] = slopeOf(
      [cell[0] + ox, cell[1] + oy, cell[2] + oz],
      lattice,
      salt,
    );
    return sx * (f[0] - ox) + sy * (f[1] - oy) + sz * (f[2] - oz);
  };
  const [ux, uy, uz] = [fade(f[0]), fade(f[1]), fade(f[2])];
  const row = (oy: number, oz: number) =>
    mix(corner(0, oy, oz), corner(1, oy, oz), ux);
  return mix(mix(row(0, 0), row(1, 0), uy), mix(row(0, 1), row(1, 1), uy), uz);
};

/** `octaves` of clouds-bake.wgsl. */
const octaves = (
  q: Point,
  { first, salt, folded }: (typeof CHANNELS)[number],
  shapeSalt: number,
  finest: number,
): number => {
  let sum = 0;
  let weight = 0.5;
  for (let k = 0, lattice = first; k < 6 && lattice <= finest; k += 1) {
    const n = gradientNoise(
      [q[0] * lattice, q[1] * lattice, q[2] * lattice],
      lattice,
      (shapeSalt + salt + k * 101) >>> 0,
    );
    sum += weight * (folded ? Math.abs(n) * 2.8 - 0.7 : n * 1.4);
    weight *= 0.5;
    lattice *= 2;
  }
  return sum;
};

/**
 * The farthest a texel's r, g and b stand from their middle together, over
 * every level the bake fills: each channel's 8-bit step rounded away from the
 * middle, so no rounding of the GPU's floats can stand it farther. A level's
 * read is trilinear between its texels and a mip blend is a mix of two
 * levels, so no read stands farther than its texels.
 */
const farthestTexel = (salt: number): number => {
  let farthest = 0;
  const levels = Math.log2(NOISE_SIZES.shape) + 1;
  for (const size of Array.from(
    { length: levels },
    (_, level) => NOISE_SIZES.shape >> level,
  )) {
    const finest = size >> 1;
    for (let i = 0; i < size ** 3; i += 1) {
      const q: Point = [
        ((i % size) + 0.5) / size,
        ((Math.floor(i / size) % size) + 0.5) / size,
        (Math.floor(i / size ** 2) + 0.5) / size,
      ];
      const off = CHANNELS.map((channel) => {
        const value = Math.min(
          Math.max(0.5 + 0.5 * octaves(q, channel, salt, finest), 0),
          1,
        );
        const stepped =
          value >= 0.5
            ? Math.ceil(value * 255) / 255
            : Math.floor(value * 255) / 255;
        return stepped - 0.5;
      });
      farthest = Math.max(farthest, Math.hypot(...off));
    }
  }
  return farthest;
};

describe('SHAPE_SPREAD', () => {
  it('bakes the octaves this test re-bakes — on failure, port the bake’s change here', () => {
    for (const line of [
      '0.5 + 0.5 * octaves(q, 4u, salt, false)',
      '0.5 + 0.5 * octaves(q, 8u, salt + 1000u, true)',
      '0.5 + 0.5 * octaves(q, 2u, salt + 2000u, false)',
      'select(n * 1.4, abs(n) * 2.8 - 0.7, folded)',
      'salt + k * 101u',
    ])
      assert.ok(CLOUDS_BAKE.listing.includes(line), line);
  });

  it('holds the baked shape volume’s farthest texel within a metre of bend — on failure, set it to the printed value', () => {
    const salt = constant(CLOUDS_NUMBERS.listing, 'CLOUDS_SHAPE_SALT');
    const bend = 2 * constant(CLOUDS_HEAPS.listing, 'HEAP_BEND');
    const farthest = farthestTexel(salt);
    const message = `farthest texel ${String(farthest)}`;
    assert.ok(SHAPE_SPREAD >= farthest, message);
    assert.ok((SHAPE_SPREAD - farthest) * bend < 1, message);
  });
});
