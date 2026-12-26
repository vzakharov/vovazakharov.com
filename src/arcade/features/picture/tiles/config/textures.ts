import type { Seeded } from '@/kernel/shared/typings';

import { type Box, speckle } from '../../canvas';
import { SLOT } from '../../colour';

/** Which of the four pictures of something that moves. */
export type Animated = { pictured: number };

/** A dot of a cell that is filled, as what fills it sees it: how large the cell is, and a seed of its own, so that no two rocks are alike. */
type Dot = Box &
  Seeded &
  Animated & {
    /** How many dots in from the nearest open side it is, 0 at the very edge. */
    within: number;
    /** Whether that side is the upper or the left one, where the light comes from. */
    isLit: boolean;
  };

/** The slot a dot is painted from; 0 leaves what is behind it. */
type Texture = (dot: Dot) => number;

const { main, shade, light, second, deep, dark } = SLOT;

const lined = ({ within }: Dot, from: number, to = from + 1): boolean =>
  within >= from && within < to;

/** The light and the shady side of a block. */
const bevelled = (dot: Dot, thick: number): number => {
  if (dot.within >= thick) return 0;
  return dot.isLit ? light : shade;
};

/** What solid ground may be of. */
export const WALLS = {
  /** A lit line round it, and nothing in it. */
  neon: (dot) => (lined(dot, 1, 2) ? main : 0),
  frame: (dot) => (lined(dot, 0) ? main : 0),
  double: (dot) => (lined(dot, 0, 1) || lined(dot, 3, 4) ? main : 0),
  tube: (dot) =>
    lined(dot, 0)
      ? shade
      : lined(dot, 1)
        ? main
        : lined(dot, 2)
          ? light
          : lined(dot, 3)
            ? main
            : 0,
  block: (dot) => bevelled(dot, Math.max(1, dot.wide / 8)) || main,
  tiles: ({ x, y, wide, tall }) =>
    x === 0 || y === 0 ? light : x === wide - 1 || y === tall - 1 ? deep : main,
  brick: ({ x, y, wide, tall }) => {
    const course = Math.floor((y * 2) / tall);
    const joint = Math.floor((course * wide) / 2);
    if (y % Math.floor(tall / 2) === 0) return deep;
    if (x === joint) return deep;
    return y % Math.floor(tall / 2) === 1 ? light : main;
  },
  rock: ({ x, y, seed, within, isLit }) => {
    const grain = speckle(x >> 1, y >> 1, seed);
    if (within < 1) return isLit ? light : dark;
    return grain < 0.18 ? shade : grain > 0.88 ? light : main;
  },
  hedge: ({ x, y, seed, within }) => {
    const leaf = speckle(x, y, seed);
    if (within < 1 && leaf < 0.4) return 0;
    return leaf < 0.34 ? shade : leaf > 0.8 ? light : main;
  },
  panel: ({ x, y, wide, tall, within, isLit }) => {
    if (within < 1) return isLit ? light : dark;
    const isRivet = (x === 2 || x === wide - 3) && (y === 2 || y === tall - 3);
    if (isRivet) return light;
    return x === 0 || y === 0 ? shade : main;
  },
  stripes: ({ x, y, within }) =>
    within < 1 ? second : (x + y) % 6 < 3 ? main : shade,
  dots: ({ x, y, within }) =>
    within < 1 ? main : (x + y) % 2 === 0 ? shade : 0,
  crystal: ({ x, y, wide, tall, within, isLit }) => {
    if (within < 1) return isLit ? light : shade;
    const falls = x / wide + y / tall < 1;
    const climbs = x / wide > y / tall;
    return falls && climbs ? light : falls ? main : climbs ? main : shade;
  },
  planks: ({ x, y, tall, seed }) => {
    const board = Math.max(3, Math.floor(tall / 3));
    if (y % board === board - 1) return deep;
    if (speckle(x >> 2, Math.floor(y / board), seed) < 0.12) return shade;
    return y % board === 0 ? light : main;
  },
  circuit: ({ x, y, wide, tall, within, seed }) => {
    if (within < 1) return main;
    const [cx, cy] = [wide >> 1, tall >> 1];
    const turns = speckle(seed, 3) < 0.5;
    if (x === cx && (turns || y > cy)) return second;
    if (y === cy && (!turns || x > cx)) return second;
    return deep;
  },
} satisfies Record<string, Texture>;
export type Wall = keyof typeof WALLS;

/** What lies flat and is gone over: a trail, water, what ground was won. */
export const FLOORS = {
  sheet: (dot) => (lined(dot, 0) ? light : main),
  hatch: ({ x, y, within }) =>
    within < 1 ? main : (x - y + 64) % 4 < 2 ? shade : main,
  screen: ({ x, y, within }) =>
    within < 1 ? main : (x + y) % 2 === 0 ? main : 0,
  waves: ({ x, y, wide, tall, pictured }) => {
    const roll = Math.floor((pictured * wide) / 4);
    const crest = Math.abs(((x + roll) % wide) - wide / 2) * (tall / 3 / wide);
    const level = (y + Math.floor(crest)) % Math.max(4, tall >> 1);
    return level === 0 ? light : level === 1 ? main : shade;
  },
  studs: ({ x, y, wide, tall, within }) => {
    const [ax, ay] = [
      Math.abs(x + 0.5 - wide / 2),
      Math.abs(y + 0.5 - tall / 2),
    ];
    return ax + ay < wide / 3.4 ? light : within < 1 ? main : shade;
  },
  weave: ({ x, y, wide, tall }) =>
    Math.floor((x * 2) / wide) === Math.floor((y * 2) / tall) ? main : shade,
  bubbles: ({ x, y, seed, pictured, wide, tall }) => {
    const middle = Math.floor(speckle(seed, 1) * (wide - 4)) + 2;
    const rise =
      (Math.floor(speckle(seed, 2) * tall) + tall - pictured * 2) % tall;
    const far = Math.abs(x - middle) + Math.abs(y - rise);
    return far < 2 ? light : far === 2 ? main : shade;
  },
  tufts: ({ x, y, seed, pictured }) => {
    const blade = speckle(x + (y > 4 ? 0 : pictured >> 1), y >> 2, seed);
    return blade < 0.3 ? light : blade < 0.62 ? main : shade;
  },
  embers: ({ x, y, seed, pictured }) => {
    const heat = speckle(x >> 1, y >> 1, seed + pictured);
    return heat < 0.25 ? second : heat < 0.7 ? main : shade;
  },
} satisfies Record<string, Texture>;
export type Floor = keyof typeof FLOORS;

export const TEXTURES: Readonly<Record<Wall | Floor, Texture>> = {
  ...WALLS,
  ...FLOORS,
};
export type TextureName = keyof typeof TEXTURES;
