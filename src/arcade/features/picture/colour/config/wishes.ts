import type { Role } from '@/arcade/entities/game';

/** The hues, in OKLCH degrees, a kind of the role is looked for among, and how light it is. */
type Wish = { hues: readonly number[]; light: number; strong: number };

export const RED = 27;
export const ORANGE = 58;
export const YELLOW = 102;
export const GREEN = 143;
export const CYAN = 200;
export const BLUE = 262;
export const VIOLET = 300;
export const MAGENTA = 330;
export const PINK = 5;

/** What harms is hot, what helps is cool or green, what is wanted shines like gold or sweets. */
export const WISHES: Record<Role, Wish> = {
  you: { hues: [YELLOW, CYAN, GREEN], light: 0.87, strong: 0.17 },
  quarry: { hues: [YELLOW, PINK, ORANGE, CYAN], light: 0.82, strong: 0.17 },
  changed: { hues: [CYAN, GREEN, VIOLET], light: 0.74, strong: 0.15 },
  tool: { hues: [CYAN, GREEN, YELLOW], light: 0.8, strong: 0.15 },
  foe: { hues: [RED, MAGENTA, VIOLET, ORANGE], light: 0.66, strong: 0.24 },
  ward: { hues: [PINK, CYAN, YELLOW], light: 0.82, strong: 0.13 },
  place: { hues: [GREEN, BLUE, VIOLET], light: 0.7, strong: 0.18 },
  ground: { hues: [BLUE], light: 0.56, strong: 0.16 },
  hazard: { hues: [ORANGE, RED, GREEN], light: 0.7, strong: 0.22 },
  shot: { hues: [YELLOW, CYAN, PINK], light: 0.93, strong: 0.09 },
  trail: { hues: [CYAN, VIOLET, GREEN], light: 0.6, strong: 0.16 },
  supply: { hues: [GREEN, PINK, CYAN], light: 0.8, strong: 0.2 },
};

/** Who gets the hue it wishes for first. */
export const FIRST: readonly Role[] = [
  'you',
  'foe',
  'quarry',
  'hazard',
  'tool',
  'supply',
  'ward',
  'changed',
  'place',
  'shot',
  'trail',
  'ground',
];
