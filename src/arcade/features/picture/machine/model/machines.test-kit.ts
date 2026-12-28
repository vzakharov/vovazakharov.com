import { blankGlass, type Glass } from '@/arcade/shared/glass';
import { rollsOf } from '@/arcade/shared/rolls';
import {
  begin,
  bodyOf,
  compile,
  type Design,
  gameOf,
  type GameRole,
  HAPPENINGS,
  invent,
  PLAIN_LAWS,
  ROLES,
  stockOf,
  TELL_NOBODY,
  tick,
  tileOf,
  wordsOf,
} from '@/arcade/entities/game';

import { type ChipName, CHIPS } from '../../hardware';
import type { Mark, Scene } from '../../scene';
import type { Machine } from './machine';

export const CHIP_NAMES = Object.keys(CHIPS).filter(
  (name): name is ChipName => name in CHIPS,
);

const TILES: ReadonlySet<GameRole> = new Set([
  'ground',
  'changed',
  'place',
  'trail',
  'supply',
]);

/** Every role, and some twice: as many kinds as a design may have. */
const CROWD: readonly GameRole[] = [
  ...ROLES,
  'quarry',
  'foe',
  'hazard',
  'ground',
];

/** A design with all there can be in one, on a board of any size: not a game to play, but nothing is missing from its picture. */
export const crowdedOn = (wide: number, tall: number): Design => ({
  board: { wide, tall, plan: 'open', wall: CROWD.indexOf('ground') },
  laws: PLAIN_LAWS,
  kinds: CROWD.map((role) =>
    TILES.has(role)
      ? tileOf({ role, stock: stockOf(3), solid: role === 'ground' })
      : bodyOf({ role, stock: stockOf(role === 'you' ? 1 : 2), hued: true }),
  ),
  rules: [],
  reactions: [],
  aim: { want: 'none', of: 1 },
  losses: [{ when: 'late', ticks: 900 }],
  control: 'walk',
  deed: null,
  meter: { full: 10, drains: 0 },
  lives: 3,
  quickens: 0.1,
  seed: 11,
  leads: [],
});

/** The first game that `number`'s dice make. */
export function designOf(number: number): Design {
  const rolls = rollsOf(String(number)).under('game');
  for (let nth = 0; nth < 200; nth += 1) {
    const dice = rolls.under(`try/${String(nth)}`);
    const genome = invent(dice);
    const design = genome === null ? null : compile(genome, dice);
    if (design !== null) return design;
  }
  throw new Error(`No game came of ${String(number)}`);
}

/** A machine that plays `design`, all else about it thrown by `number`'s dice. */
export function machineOf(design: Design, number = 1): Machine {
  const rolls = rollsOf(String(number));
  return {
    design,
    words: wordsOf({ design, rolls: rolls.under('words') }),
    glyphs: null,
    rolls: rolls.under('look'),
  };
}

/** `design` a second into a round, where all that can happen has just done so in the middle of the board. */
export function sceneOf(design: Design): Scene {
  const game = gameOf(design);
  const world = begin(game, 1);
  for (let gone = 0; gone < 30; gone += 1) tick(game, world, 0, TELL_NOBODY);
  const marks = HAPPENINGS.map(
    (what, nth): Mark => ({
      what,
      kind: nth % design.kinds.length,
      x: game.wide / 2,
      y: game.tall / 2,
      ago: nth / HAPPENINGS.length,
    }),
  );
  return {
    show: 'game',
    game,
    world,
    since: 0.4,
    marks,
    over: null,
    seconds: 1.5,
  };
}

/** What `paint` leaves on a glass, dot by dot. */
export function painted(
  paint: (glass: Glass) => void,
  wide?: number,
  tall?: number,
): Uint32Array {
  const glass = blankGlass(wide, tall);
  paint(glass);
  return new Uint32Array(glass.pixels.buffer);
}
