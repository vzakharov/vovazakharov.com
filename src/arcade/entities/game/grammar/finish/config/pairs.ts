import type { WithSpeed } from '@/kernel/shared/typings';

import type { Body, Control, Plan, WithPlace } from '../../../design';

const OPEN: readonly Plan[] = ['open'];
const LOOSELY: readonly Plan[] = [
  'open',
  'pillars',
  'blocks',
  'rooms',
  'rings',
  'halves',
];
/** What those get about in who can do without cells, or never stop. */
const COURSES: readonly Plan[] = [...LOOSELY, 'loop'];
const ANYHOW: readonly Plan[] = [...LOOSELY, 'maze', 'caves', 'lanes', 'solid'];

/** What each way of steering can get about in. */
export const PLANS_FOR: Record<Control, readonly Plan[]> = {
  walk: ANYHOW,
  glide: [...COURSES, 'maze', 'caves', 'lanes'],
  float: [...COURSES, 'caves', 'lanes'],
  skid: COURSES,
  ship: ['open', 'pillars', 'caves', 'loop'],
  car: ['loop', 'open', 'pillars', 'blocks'],
  run: ['ledges', 'blocks', 'open', 'pillars'],
  flap: ['ledges', 'blocks', 'open'],
  rail: OPEN,
  rim: OPEN,
  swing: OPEN,
  turret: OPEN,
  tilt: ['open', 'pillars', 'blocks', 'rooms', 'halves'],
  hand: ['open', 'pillars', 'blocks', 'halves'],
  drop: ['open', 'halves'],
};

/** What each can get about in against a rival: with a net to jump at where it is one who falls. */
export const COURTS_FOR = {
  walk: ['open', 'pillars'],
  glide: ['open', 'pillars'],
  float: ['open', 'pillars'],
  skid: ['open', 'pillars'],
  ship: OPEN,
  run: ['halves'],
  flap: ['halves'],
  rail: OPEN,
} satisfies Partial<Record<Control, readonly Plan[]>>;

/** How likely each is where all fit: what has the most of a game to itself, the most. */
export const CONTROL_WEIGHTS: Record<Control, number> = {
  walk: 2,
  glide: 1.4,
  float: 1.6,
  skid: 1.2,
  ship: 1,
  car: 1.6,
  run: 2,
  flap: 1.4,
  rail: 1.6,
  rim: 1.4,
  swing: 1.4,
  turret: 1.2,
  tilt: 1.5,
  hand: 1,
  drop: 1,
};

export const PLAN_WEIGHTS: Record<Plan, number> = {
  open: 1.2,
  pillars: 1,
  blocks: 1,
  rooms: 0.9,
  rings: 0.9,
  halves: 0.5,
  maze: 1.6,
  caves: 1.1,
  lanes: 0.3,
  solid: 0.7,
  ledges: 3,
  loop: 2.4,
};

/** What the player is, under each way of steering. */
type Player = WithSpeed &
  WithPlace & {
    gait: Body['gait'];
    /** How much of its speed one steered so keeps on a way that turns; all of it unless told. */
    keeps?: number;
  };

export const PLAYERS: Record<Control, Player> = {
  walk: { speed: 7, gait: 'cells', place: 'centre' },
  glide: { speed: 6.5, gait: 'cells', place: 'centre' },
  float: { speed: 7, gait: 'free', place: 'centre' },
  skid: { speed: 9, gait: 'free', place: 'centre', keeps: 0.75 },
  ship: { speed: 9, gait: 'free', place: 'centre', keeps: 0.6 },
  car: { speed: 11, gait: 'free', place: 'centre', keeps: 0.44 },
  run: { speed: 7.5, gait: 'free', place: 'bottom' },
  flap: { speed: 7.5, gait: 'free', place: 'bottom' },
  rail: { speed: 11, gait: 'free', place: 'bottom' },
  rim: { speed: 13, gait: 'free', place: 'bottom' },
  swing: { speed: 8, gait: 'free', place: 'centre' },
  turret: { speed: 1, gait: 'free', place: 'centre' },
  tilt: { speed: 1, gait: 'free', place: 'centre' },
  hand: { speed: 12, gait: 'free', place: 'centre' },
  drop: { speed: 2.6, gait: 'cells', place: 'top' },
};
