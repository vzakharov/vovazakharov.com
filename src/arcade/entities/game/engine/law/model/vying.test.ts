import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TICKS } from '../../../design';
import { RACE, SCRAMBLE } from '../../../design/index.test-only';
import { tick } from '../../play';
import { begin, standingOf } from '../../round';
import {
  AT,
  type Game,
  gameOf,
  GOT,
  kindOf,
  PLAYER,
  setMark,
  TELL_NOBODY,
  whole,
  type World,
} from '../../world';
import { isNextFor, lapOf, rankOf, zealOf } from './vying';

const race = gameOf(RACE);
const [GATE, RIVAL] = [2, 3];
const MINUTE = 60 * TICKS;

/** Has nobody at the stick until it is over, for so many ticks at the most. */
function wait(game: Game, world: World, ticks: number): void {
  for (let n = 0; n < ticks; n += 1) {
    if (standingOf(game, world).status !== 'playing') return;
    tick(game, world, 0, TELL_NOBODY);
  }
}

const bodiesOf = (world: World, kind: number): number[] =>
  Array.from({ length: whole(world, AT.bodies) }, (_, body) => body).filter(
    (body) => kindOf(world, body) === kind,
  );

describe('those who vie', () => {
  it('get all the way round whatever the road, and so beat who stands still', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const game = gameOf({ ...RACE, seed });
      const world = begin(game, 1);
      wait(game, world, 4 * MINUTE);
      assert.equal(standingOf(game, world).status, 'lost', String(seed));
    }
  });

  it('gather in a maze until more than half of it is theirs, however they get about', () => {
    for (const gait of ['cells', 'free'] as const) {
      const kinds = SCRAMBLE.kinds.map((kind, id) =>
        id === RIVAL && kind.form === 'body' ? { ...kind, gait } : kind,
      );
      for (let seed = 1; seed <= 12; seed += 1) {
        const maze = gameOf({ ...SCRAMBLE, kinds, seed });
        const world = begin(maze, 1);
        wait(maze, world, MINUTE);
        const { status } = standingOf(maze, world);
        assert.equal(status, 'lost', `${gait} ${String(seed)}`);
      }
    }
  });

  it('go the faster the farther they are behind, and no two alike', () => {
    const world = begin(race, 1);
    const [one = 0, other = 0] = bodiesOf(world, RIVAL);
    const even = zealOf(race, world, one);
    assert.notEqual(even, zealOf(race, world, other));
    world.whole[AT.next] = 4;
    assert.ok(zealOf(race, world, one) > even);
    setMark(world, one, GOT, 8);
    assert.ok(zealOf(race, world, one) < even);
  });
});

describe('a course', () => {
  it('has one gate next for each, the first again after the last', () => {
    const world = begin(race, 1);
    const nextAt = (got: number): number[] => {
      world.whole[AT.next] = got;
      return bodiesOf(world, GATE).filter((gate) =>
        isNextFor(race, world, PLAYER, gate),
      );
    };
    const lap = [0, 1, 2, 3, 4, 5].flatMap((got) => nextAt(got));
    assert.equal(new Set(lap).size, 6);
    assert.deepEqual(nextAt(6), lap.slice(0, 1));
  });
});

describe('the places of a race', () => {
  it('are by gates, and between two by the way that is left', () => {
    const world = begin(race, 1);
    assert.deepEqual(rankOf(race, world), { which: 1, among: 3 });
    const [one = 0, other = 0] = bodiesOf(world, RIVAL);
    setMark(world, one, GOT, 1);
    assert.deepEqual(rankOf(race, world), { which: 2, among: 3 });
    setMark(world, other, GOT, 2);
    assert.deepEqual(rankOf(race, world), { which: 3, among: 3 });
    world.whole[AT.next] = 3;
    assert.deepEqual(rankOf(race, world), { which: 1, among: 3 });
  });

  it('are none where nobody vies', () => {
    const alone = gameOf({
      ...RACE,
      kinds: RACE.kinds.slice(0, 3),
      rules: RACE.rules.slice(0, 1),
      losses: [],
    });
    assert.equal(rankOf(alone, begin(alone, 1)), null);
  });
});

describe('lapOf', () => {
  it('counts the times round, and the last of them to the end', () => {
    const world = begin(race, 1);
    const at = (next: number) => {
      world.whole[AT.next] = next;
      return lapOf(race, world);
    };
    assert.deepEqual(at(0), { which: 1, among: 5 });
    assert.deepEqual(at(5), { which: 1, among: 5 });
    assert.deepEqual(at(6), { which: 2, among: 5 });
    assert.deepEqual(at(30), { which: 5, among: 5 });
  });

  it('is none where once is all', () => {
    const once = gameOf({ ...RACE, aim: { want: 'order', of: 2, count: 6 } });
    assert.equal(lapOf(once, begin(once, 1)), null);
  });
});
