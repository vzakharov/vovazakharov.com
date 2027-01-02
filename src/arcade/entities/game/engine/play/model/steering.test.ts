import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PAD } from '@/arcade/shared/pad';

import type { Control } from '../../../design';
import { LAMPS } from '../../../design/index.test-only';
import { begin } from '../../round';
import {
  type Game,
  gameOf,
  HEADING,
  mark,
  PLAYER,
  real,
  TELL_NOBODY,
  VX,
  VY,
  type World,
} from '../../world';
import { tick } from './tick';

const openTo = (control: Control): Game =>
  gameOf({
    ...LAMPS,
    control,
    board: { ...LAMPS.board, wide: 40, tall: 40 },
    kinds: LAMPS.kinds.slice(0, 4),
    rules: [],
    leads: [],
  });

const hold = (game: Game, world: World, input: number, ticks: number): void => {
  for (let n = 0; n < ticks; n += 1) tick(game, world, input, TELL_NOBODY);
};

const speedOf = (world: World): number =>
  Math.abs(real(world, PLAYER, VX)) + Math.abs(real(world, PLAYER, VY));

const headed = (world: World): number => mark(world, PLAYER, HEADING);

describe('a car', () => {
  const car = openTo('car');

  it('stands until it is given gas, and rolls to a stop without it', () => {
    const world = begin(car, 1);
    hold(car, world, 0, 20);
    assert.equal(speedOf(world), 0);
    hold(car, world, PAD.up, 20);
    assert.equal(headed(world), 0);
    assert.ok(real(world, PLAYER, VX) > 0.1);
    assert.equal(real(world, PLAYER, VY), 0);
    hold(car, world, 0, 200);
    assert.ok(speedOf(world) < 0.01);
  });

  it('goes where it is turned, where a ship drifts on as it went', () => {
    const asideOf = (game: Game): number => {
      const world = begin(game, 1);
      hold(game, world, PAD.up, 20);
      hold(game, world, PAD.right, 1);
      const turned = headed(world);
      assert.ok(turned > 0);
      hold(game, world, PAD.right, 5);
      hold(game, world, PAD.up, 6);
      return real(world, PLAYER, VX) / speedOf(world);
    };
    assert.ok(asideOf(car) < asideOf(openTo('ship')));
  });

  it('backs away from what it stands against', () => {
    const world = begin(car, 1);
    hold(car, world, PAD.down, 30);
    assert.equal(headed(world), 0);
    assert.ok(real(world, PLAYER, VX) < 0);
  });

  it('turns about slowly where it stands', () => {
    const [standing, going] = [begin(car, 1), begin(car, 1)];
    hold(car, going, PAD.up, 20);
    for (const world of [standing, going]) hold(car, world, PAD.right, 6);
    assert.ok(headed(standing) < headed(going));
  });
});
