import { bodyOf, PLAIN_LAWS, stockOf, tileOf } from '../lib/makers';
import type { Design } from './design';
import { YOU } from './kinds';

const [WALL, GATE, RIVAL] = [1, 2, 3];
const GATES = 6;

/** Five times round a road, through the gates along it, against two who go round it too. */
export const RACE: Design = {
  board: { wide: 25, tall: 17, plan: 'loop', wall: WALL },
  laws: PLAIN_LAWS,
  kinds: [
    bodyOf({
      role: 'you',
      speed: 11,
      halfWidth: 0.4,
      stock: stockOf(1, { place: 'start' }),
    }),
    tileOf({ role: 'ground', solid: true, stock: stockOf(0) }),
    bodyOf({
      role: 'quarry',
      halfWidth: 1.5,
      stock: stockOf(GATES, { place: 'along' }),
    }),
    bodyOf({
      role: 'foe',
      drive: { do: 'vie', after: GATE },
      speed: 4.5,
      halfWidth: 0.4,
      stock: stockOf(2, { place: 'start' }),
    }),
  ],
  rules: [
    { a: YOU, b: GATE, terms: 'any', does: [{ do: 'tally' }], why: 'aim' },
    { a: RIVAL, b: GATE, terms: 'any', does: [{ do: 'tally' }], why: 'peril' },
  ],
  reactions: [],
  aim: { want: 'order', of: GATE, count: GATES * 5 },
  losses: [{ when: 'beaten', by: RIVAL }],
  control: 'car',
  deed: null,
  meter: null,
  lives: 3,
  quickens: 0,
  seed: 11,
  leads: [{ a: YOU, b: GATE, bond: 1 }],
};

/** Everything there is to be gathered in a maze, by the player and by two who are after it as well. */
export const SCRAMBLE: Design = {
  ...RACE,
  board: { wide: 25, tall: 17, plan: 'maze', wall: WALL },
  kinds: [
    bodyOf({ role: 'you', speed: 7, stock: stockOf(1) }),
    tileOf({ role: 'ground', solid: true, stock: stockOf(0) }),
    tileOf({ role: 'quarry', stock: stockOf(1, { place: 'everywhere' }) }),
    bodyOf({
      role: 'foe',
      drive: { do: 'vie', after: GATE },
      speed: 6,
      stock: stockOf(2, { place: 'far' }),
    }),
  ],
  rules: RACE.rules.map((rule) => ({
    ...rule,
    does: [{ do: 'end', to: 'b' }, { do: 'tally' }],
  })),
  aim: { want: 'none', of: GATE },
  control: 'walk',
};
