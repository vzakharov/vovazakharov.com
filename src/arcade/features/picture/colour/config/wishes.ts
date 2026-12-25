import type { Role } from '@/arcade/entities/game';

/** The hues, in OKLCH degrees, a kind of the role is looked for among, and how light it is. */
type Wish = { hues: readonly number[]; light: number; strong: number };

export const RED_HUE = 27;
export const ORANGE_HUE = 58;
export const YELLOW_HUE = 102;
export const GREEN_HUE = 143;
export const CYAN_HUE = 200;
export const BLUE_HUE = 262;
export const VIOLET = 300;
export const MAGENTA_HUE = 330;
export const PINK = 5;

/** What harms is hot, what helps is cool or green, what is wanted shines like gold or sweets. */
export const WISHES: Record<Role, Wish> = {
  you: { hues: [YELLOW_HUE, CYAN_HUE, GREEN_HUE], light: 0.87, strong: 0.17 },
  quarry: {
    hues: [YELLOW_HUE, PINK, ORANGE_HUE, CYAN_HUE],
    light: 0.82,
    strong: 0.17,
  },
  changed: { hues: [CYAN_HUE, GREEN_HUE, VIOLET], light: 0.74, strong: 0.15 },
  tool: { hues: [CYAN_HUE, GREEN_HUE, YELLOW_HUE], light: 0.8, strong: 0.15 },
  foe: {
    hues: [RED_HUE, MAGENTA_HUE, VIOLET, ORANGE_HUE],
    light: 0.66,
    strong: 0.24,
  },
  ward: { hues: [PINK, CYAN_HUE, YELLOW_HUE], light: 0.82, strong: 0.13 },
  place: { hues: [GREEN_HUE, BLUE_HUE, VIOLET], light: 0.7, strong: 0.18 },
  ground: { hues: [BLUE_HUE], light: 0.56, strong: 0.16 },
  hazard: { hues: [ORANGE_HUE, RED_HUE, GREEN_HUE], light: 0.7, strong: 0.22 },
  shot: { hues: [YELLOW_HUE, CYAN_HUE, PINK], light: 0.93, strong: 0.09 },
  trail: { hues: [CYAN_HUE, VIOLET, GREEN_HUE], light: 0.6, strong: 0.16 },
  supply: { hues: [GREEN_HUE, PINK, CYAN_HUE], light: 0.8, strong: 0.2 },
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
