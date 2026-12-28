import { bodyOf, PLAIN_LAWS, stockOf, tileOf } from '../lib/makers';
import { everyShape } from '../lib/shapes';
import type { Design, Pull } from './design';
import { RACE, SCRAMBLE } from './races.test-kit';

const WALL = tileOf({ role: 'ground', solid: true, stock: stockOf(0) });

/** Fireflies light lamps and run from the player, who herds them; moths put lamps out. */
export const LAMPS: Design = {
  board: { wide: 24, tall: 18, plan: 'open', wall: 1 },
  laws: PLAIN_LAWS,
  kinds: [
    bodyOf({ role: 'you', speed: 7, stock: stockOf(1, { place: 'centre' }) }),
    WALL,
    tileOf({ role: 'quarry', stock: stockOf(7) }),
    tileOf({ role: 'changed', stock: stockOf(0) }),
    bodyOf({
      role: 'tool',
      drive: { do: 'flee', whom: 0, within: 5 },
      speed: 5,
      stock: stockOf(4),
    }),
    bodyOf({
      role: 'foe',
      drive: { do: 'chase', whom: 0 },
      speed: 3,
      stock: stockOf(1, { more: 1, place: 'far' }),
    }),
  ],
  rules: [
    {
      a: 4,
      b: 2,
      terms: 'any',
      does: [
        { do: 'turn', to: 'b', into: 3 },
        { do: 'score', points: 20 },
      ],
      why: 'means',
    },
    {
      a: 5,
      b: 3,
      terms: 'any',
      does: [{ do: 'turn', to: 'b', into: 2 }],
      why: 'peril',
    },
    {
      a: 0,
      b: 5,
      terms: 'any',
      does: [{ do: 'end', to: 'a' }],
      why: 'peril',
    },
  ],
  reactions: [],
  aim: { want: 'none', of: 2 },
  losses: [],
  control: 'float',
  deed: null,
  meter: null,
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [
    { a: 4, b: 2, bond: 1 },
    { a: 0, b: 5, bond: -1 },
  ],
};

/** A turning ship among drifting rocks, which it shoots into smaller ones. */
const ROCKS: Design = {
  board: { wide: 24, tall: 18, plan: 'open', wall: 0 },
  laws: { ...PLAIN_LAWS, edges: 'wrap' },
  kinds: [
    bodyOf({ role: 'you', speed: 9, stock: stockOf(1, { place: 'centre' }) }),
    bodyOf({
      role: 'quarry',
      drive: { do: 'drift' },
      speed: 2,
      halfWidth: 1,
      ghostly: true,
      stock: stockOf(4, { more: 1, place: 'far' }),
    }),
    bodyOf({
      role: 'quarry',
      drive: { do: 'drift' },
      speed: 3.5,
      halfWidth: 0.5,
      ghostly: true,
      stock: stockOf(0),
    }),
    bodyOf({
      role: 'shot',
      drive: { do: 'drift' },
      speed: 15,
      halfWidth: 0.15,
      fuse: 34,
      stock: stockOf(0),
    }),
  ],
  rules: [
    {
      a: 3,
      b: 1,
      terms: 'any',
      does: [
        { do: 'end', to: 'a' },
        { do: 'bring', kind: 2, count: 2, at: 'here' },
        { do: 'end', to: 'b' },
        { do: 'score', points: 20 },
      ],
      why: 'means',
    },
    {
      a: 3,
      b: 2,
      terms: 'any',
      does: [
        { do: 'end', to: 'a' },
        { do: 'end', to: 'b' },
        { do: 'score', points: 50 },
        { do: 'tally' },
      ],
      why: 'aim',
    },
    { a: 0, b: 1, terms: 'any', does: [{ do: 'end', to: 'a' }], why: 'peril' },
    { a: 0, b: 2, terms: 'any', does: [{ do: 'end', to: 'a' }], why: 'peril' },
  ],
  reactions: [],
  aim: { want: 'tally', count: 8 },
  losses: [],
  control: 'ship',
  deed: { do: 'shoot', kind: 3, most: 4, lull: 6, spends: 0 },
  meter: null,
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [
    { a: 3, b: 1, bond: 1 },
    { a: 3, b: 2, bond: 1 },
    { a: 0, b: 1, bond: -1 },
    { a: 0, b: 2, bond: -1 },
  ],
};

/** A runner under a pull that turns over, gathering in a dark place of ledges. */
const LEDGES: Design = {
  board: { wide: 24, tall: 18, plan: 'ledges', wall: 1 },
  laws: { ...PLAIN_LAWS, pull: 'down', litWithin: 6 },
  kinds: [
    bodyOf({
      role: 'you',
      speed: 7,
      heavy: true,
      stock: stockOf(1, { place: 'bottom' }),
    }),
    WALL,
    bodyOf({ role: 'quarry', stock: stockOf(7) }),
    bodyOf({
      role: 'foe',
      drive: { do: 'patrol' },
      speed: 3,
      heavy: true,
      stock: stockOf(3, { place: 'far' }),
    }),
    tileOf({
      role: 'hazard',
      spreads: { every: 40, chance: 0.4, over: 0 },
      fades: { after: 200, into: 0 },
      stock: stockOf(2, { again: 90 }),
    }),
  ],
  rules: [
    {
      a: 0,
      b: 2,
      terms: 'any',
      does: [
        { do: 'end', to: 'b' },
        { do: 'score', points: 10 },
      ],
      why: 'aim',
    },
    {
      a: 0,
      b: 3,
      terms: 'above',
      does: [
        { do: 'end', to: 'b' },
        { do: 'fling', to: 'a' },
      ],
      why: 'means',
    },
    { a: 0, b: 3, terms: 'any', does: [{ do: 'end', to: 'a' }], why: 'peril' },
    { a: 0, b: 4, terms: 'any', does: [{ do: 'end', to: 'a' }], why: 'peril' },
  ],
  reactions: [],
  aim: { want: 'none', of: 2 },
  losses: [{ when: 'late', ticks: 1800 }],
  control: 'run',
  deed: { do: 'flip', lull: 20, spends: 0 },
  meter: null,
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [
    { a: 0, b: 2, bond: 1 },
    { a: 0, b: 3, bond: -1 },
  ],
};

/** A maze to eat bare, from cell to cell, with a tail that grows and a meter running down. */
const CORRIDORS: Design = {
  board: { wide: 25, tall: 19, plan: 'maze', wall: 1 },
  laws: { ...PLAIN_LAWS, tailLength: 4 },
  kinds: [
    bodyOf({
      role: 'you',
      gait: 'cells',
      speed: 7,
      stock: stockOf(1, { place: 'centre' }),
    }),
    WALL,
    tileOf({ role: 'quarry', stock: stockOf(1, { place: 'everywhere' }) }),
    bodyOf({
      role: 'foe',
      gait: 'cells',
      drive: { do: 'chase', whom: 0 },
      speed: 5,
      stock: stockOf(3, { place: 'far' }),
    }),
    tileOf({ role: 'supply', stock: stockOf(3, { again: 200 }) }),
  ],
  rules: [
    {
      a: 0,
      b: 2,
      terms: 'any',
      does: [
        { do: 'end', to: 'b' },
        { do: 'score', points: 1 },
      ],
      why: 'aim',
    },
    {
      a: 0,
      b: 4,
      terms: 'any',
      does: [
        { do: 'end', to: 'b' },
        { do: 'meter', by: 30 },
        { do: 'scare', ticks: 150 },
      ],
      why: 'twist',
    },
    { a: 0, b: 3, terms: 'any', does: [{ do: 'end', to: 'a' }], why: 'peril' },
  ],
  reactions: [],
  aim: { want: 'none', of: 2 },
  losses: [{ when: 'empty' }],
  control: 'glide',
  deed: null,
  meter: { full: 60, drains: 1 },
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [
    { a: 0, b: 2, bond: 1 },
    { a: 0, b: 3, bond: -1 },
  ],
};

/** A well that pieces come down in, with a heap at the bottom: rows go when they are full. */
export const WELL: Design = {
  board: { wide: 10, tall: 16, plan: 'open', wall: 1 },
  laws: { ...PLAIN_LAWS, pull: 'down' },
  kinds: [
    bodyOf({
      role: 'you',
      gait: 'cells',
      speed: 3,
      stock: stockOf(1, { place: 'top' }),
    }),
    WALL,
    tileOf({
      role: 'quarry',
      solid: true,
      stock: stockOf(8, { place: 'heap' }),
    }),
    tileOf({ role: 'tool', solid: true, stock: stockOf(0) }),
  ],
  rules: [
    {
      a: 3,
      b: 2,
      terms: 'row',
      does: [
        { do: 'end', to: 'b' },
        { do: 'score', points: 10 },
      ],
      why: 'aim',
    },
  ],
  reactions: [],
  aim: { want: 'none', of: 2 },
  losses: [],
  control: 'drop',
  deed: null,
  meter: null,
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [],
  falling: { of: 3, shapes: everyShape(4) },
};

/** `WELL` with its pieces falling to `pull`, on a board of the shape that has room for its rows. */
const wellTo = (pull: Pull, wide: number, tall: number): Design => ({
  ...WELL,
  board: { ...WELL.board, wide, tall },
  laws: { ...WELL.laws, pull },
});

/** A well for each way down there is besides down. */
export const WELLS = {
  left: wellTo('left', 16, 10),
  right: wellTo('right', 16, 10),
  centre: wellTo('centre', 17, 17),
  out: wellTo('out', 16, 16),
};

export const DESIGNS = {
  LAMPS,
  ROCKS,
  LEDGES,
  CORRIDORS,
  RACE,
  SCRAMBLE,
  WELL,
  ...WELLS,
};
