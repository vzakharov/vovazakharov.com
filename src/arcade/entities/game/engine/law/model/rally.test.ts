import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  bodyOf,
  type Control,
  type Design,
  PLAIN_LAWS,
  type Rule,
  stockOf,
  tileOf,
} from '../../../design';
import { LAMPS } from '../../../design/index.test-only';
import { fumble } from '../../play/index.test-only';
import { begin, bodiesSeen } from '../../round';
import { AT, type Game, gameOf, whole } from '../../world';

const [THEIRS, OURS, BALL, RIVAL] = [2, 3, 4, 5];

const past = (ground: number, does: Rule['does'][number]): Rule => ({
  a: BALL,
  b: ground,
  terms: 'any',
  does: [{ do: 'end', to: 'a' }, does],
  why: 'aim',
});

const bat = (a: number): Rule => ({
  a,
  b: BALL,
  terms: 'any',
  does: [{ do: 'bounce', to: 'b' }],
  why: 'means',
});

/** A ball between two, who go about as `control` has them; over a net where they `fall`. */
function courtOf(control: Control, falls: boolean): Design {
  const size = 0.8;
  const tossed = { heavy: true, heft: 0.3, speed: 14 };
  return {
    ...LAMPS,
    board: { wide: 24, tall: 15, plan: falls ? 'halves' : 'open', wall: 1 },
    laws: { ...PLAIN_LAWS, pull: falls ? 'down' : 'none' },
    control,
    kinds: [
      bodyOf({
        role: 'you',
        speed: 8,
        halfWidth: size,
        heavy: falls,
        stock: stockOf(1, { place: 'ours' }),
      }),
      tileOf({ role: 'ground', solid: true, stock: stockOf(0) }),
      tileOf({
        role: 'place',
        solid: falls,
        stock: stockOf(1, { place: 'theirs' }),
      }),
      tileOf({
        role: 'hazard',
        solid: falls,
        stock: stockOf(1, { place: 'ours' }),
      }),
      bodyOf({
        role: 'quarry',
        drive: { do: 'drift' },
        gait: 'free',
        speed: 9,
        halfWidth: 0.35,
        stock: stockOf(1, { place: falls ? 'toss' : 'centre', again: 5 }),
        ...(falls ? tossed : {}),
      }),
      bodyOf({
        role: 'foe',
        drive: { do: 'rally', whom: BALL, errs: 1.5 },
        speed: 6,
        halfWidth: size,
        heavy: falls,
        stock: stockOf(1, { place: 'theirs' }),
      }),
    ],
    rules: [
      past(THEIRS, { do: 'tally' }),
      past(OURS, { do: 'score', points: 1 }),
      bat(0),
      bat(RIVAL),
    ],
    aim: { want: 'tally', count: 1e6 },
    leads: [],
  };
}

const COURTS: ReadonlyArray<{
  name: string;
  game: Game;
  isTheirs: (x: number, y: number) => boolean;
}> = [
  {
    name: 'the far side of a net',
    game: gameOf(courtOf('run', true)),
    isTheirs: (x, y) => x > 13 && y > 13,
  },
  {
    name: 'the top row, against one who keeps the bottom',
    game: gameOf(courtOf('rail', false)),
    isTheirs: (_, y) => y < 1,
  },
  {
    name: 'the right edge, against one who goes anywhere',
    game: gameOf(courtOf('float', false)),
    isTheirs: (x) => x > 22 && x < 23,
  },
];

describe('a rival', () => {
  for (const { name, game, isTheirs } of COURTS) {
    it(`keeps to ${name}, and lets something past in the end`, () => {
      const world = begin(game, 5);
      for (let n = 0; n < 4000; n += 1) {
        fumble(game, world, 1, n);
        const rival = bodiesSeen(world).find(({ kind }) => kind === RIVAL);
        assert.ok(rival !== undefined && isTheirs(rival.x, rival.y));
      }
      assert.ok(whole(world, AT.tally) > 0);
    });
  }
});
