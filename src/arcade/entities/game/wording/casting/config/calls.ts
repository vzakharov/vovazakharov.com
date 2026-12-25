import type { Control, Drive, GameRole } from '../../../design';
import type { Trait } from '../../lexicon';
import type { Figure } from '../../speech';

/** What is asked of whoever plays a part, and how much each trait of it counts. */
export type Call = Partial<Record<Trait, number>>;

export const BY_ROLE: Record<GameRole, Call> = {
  you: { hero: 9 },
  quarry: { loot: 1, ward: 0.5 },
  changed: { loot: 1, ward: 0.5 },
  tool: { helps: 4 },
  foe: { bad: 4 },
  ward: { ward: 4, tame: 1 },
  place: { goal: 5 },
  ground: { wall: 5 },
  hazard: { hurts: 4 },
  shot: { shot: 5 },
  trail: { trace: 5 },
  supply: { food: 5 },
};

export const BY_DRIVE: Record<Drive['do'], Call> = {
  still: {},
  drift: { floats: 2.5 },
  wander: { tame: 1 },
  patrol: { tame: 1, marches: 1 },
  chase: { hunts: 2 },
  flee: { shy: 3 },
  follow: { hunts: 1 },
  mimic: { copies: 4 },
  circle: { orbits: 4 },
  march: { marches: 4 },
  stream: { traffic: 4 },
  stalk: { sneaks: 4 },
  statue: { sneaks: 4 },
  echo: { copies: 4 },
  rally: { bad: 1 },
  vie: { bad: 1, hero: 1.5 },
};

/** The drives of what goes by a will of its own, which a thing has not. */
export const WILFUL: ReadonlyArray<Drive['do']> = [
  'wander',
  'patrol',
  'chase',
  'flee',
  'follow',
  'mimic',
  'march',
  'stalk',
  'statue',
  'echo',
  'rally',
  'vie',
];

export const ALIVE: ReadonlySet<Figure> = new Set([
  'person',
  'beast',
  'bird',
  'fish',
  'insect',
  'blob',
  'ghost',
  'robot',
  'worm',
]);

const AFOOT: readonly Figure[] = ['person', 'beast', 'robot'];
const AFLOAT: readonly Figure[] = ['craft', 'fish', 'ghost', 'bird'];

/** What the player looks like doing it. */
export const BY_CONTROL: Record<Control, readonly Figure[]> = {
  walk: AFOOT,
  glide: AFOOT,
  float: [...AFLOAT, 'insect', 'person'],
  skid: [...AFOOT, 'craft', 'fish'],
  ship: AFLOAT,
  car: ['craft', 'wheel'],
  run: AFOOT,
  flap: ['bird', 'insect', 'ghost'],
  rail: ['person', 'craft'],
  rim: ['person', 'insect', 'craft'],
  swing: ['person', 'beast', 'insect'],
  turret: ['person', 'beast'],
  tilt: ['person'],
  hand: ['person'],
  drop: ['person', 'beast', 'robot', 'blob'],
};
