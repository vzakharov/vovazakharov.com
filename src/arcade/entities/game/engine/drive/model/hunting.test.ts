import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { headingOf, HEADINGS } from '@/arcade/shared/headings';

import {
  type BoardGait,
  bodyOf,
  type Design,
  type Pack,
  type Plan,
  SIDES,
  stockOf,
  TICKS,
  tileOf,
} from '../../../design';
import { LAMPS } from '../../../design/index.test-only';
import { tick } from '../../play';
import { fumble } from '../../play/index.test-only';
import { begin } from '../../round';
import {
  apart,
  AT,
  cellOf,
  type Game,
  gameOf,
  HEADING,
  kindOf,
  LEFT,
  nearest,
  NO_WAY,
  PLAYER,
  setMark,
  setReal,
  stepsTo,
  TELL_NOBODY,
  towards,
  whole,
  type World,
  X,
  Y,
} from '../../world';

const HUNTER = 3;
const GAITS = ['cells', 'free'] as const;
const PLANS = ['open', 'maze', 'rooms', 'pillars', 'blocks'] as const;

/** A pack that keeps to its sides, one of them going straight for the player. */
const STEADY: Pack = {
  sides: ['at', 'ahead', 'across', 'flank'],
  standoff: 6,
  pounce: 3,
  waves: null,
};

const WAVES = { gather: 3 * TICKS, rush: 3 * TICKS };

/** A pack for each side its first may come from, in waves unless that one goes straight, or nobody would get to whoever keeps still. */
const PACKS = SIDES.map(
  (side): Pack => ({
    ...STEADY,
    sides: [side, ...SIDES.filter((other) => other !== side)],
    waves: side === 'at' ? null : WAVES,
  }),
);

/** A place where `count` hunters do nobody any harm, so that it goes on for good. */
const huntingGround = (
  gait: BoardGait,
  plan: Plan,
  count: number,
  pack = STEADY,
): Design => ({
  ...LAMPS,
  board: { wide: 25, tall: 19, plan, wall: 1 },
  kinds: [
    bodyOf({
      role: 'you',
      gait,
      speed: 6,
      stock: stockOf(1, { place: 'centre' }),
    }),
    tileOf({ role: 'ground', solid: true, stock: stockOf(0) }),
    tileOf({ role: 'quarry', stock: stockOf(1) }),
    bodyOf({
      role: 'foe',
      gait,
      drive: { do: 'chase', whom: 0 },
      speed: 4,
      stock: stockOf(count, { place: 'far' }),
      pack,
    }),
  ],
  rules: [],
  leads: [],
});

const huntersOf = (world: World): number[] =>
  Array.from({ length: whole(world, AT.bodies) }, (_, body) => body).filter(
    (body) => kindOf(world, body) === HUNTER,
  );

/** Every two of `bodies`. */
const pairsOf = (bodies: readonly number[]): Array<[number, number]> =>
  bodies.flatMap((one, n) =>
    bodies.slice(n + 1).map((other): [number, number] => [one, other]),
  );

/** Which share of all pairs of hunters are in one spot, over `ticks` of a player who runs about. */
function shareInOneSpot(game: Game, world: World, ticks: number): number {
  let [pairs, merged] = [0, 0];
  for (let n = 0; n < ticks; n += 8) {
    fumble(game, world, 8, n);
    for (const [one, other] of pairsOf(huntersOf(world))) {
      pairs += 1;
      if (apart(game, world, one, other) < 0.25) merged += 1;
    }
  }
  return merged / pairs;
}

/** How far the nearest hunter is from the player, squared. */
const nearestOf = (game: Game, world: World): number =>
  apart(game, world, nearest(game, world, PLAYER, HUNTER), PLAYER);

const farthestOf = (game: Game, world: World): number =>
  Math.max(...huntersOf(world).map((body) => apart(game, world, body, PLAYER)));

/** Runs `world` on by `ticks` of a player who keeps still. */
function keepStill(game: Game, world: World, ticks: number): void {
  for (let n = 0; n < ticks; n += 1) tick(game, world, 0, TELL_NOBODY);
}

/** Has a player keep still until somebody gets to them, which is to be within 40 seconds. */
function assertGotTo(game: Game, world: World, where: string): void {
  for (let n = 0; n < 40 * TICKS && nearestOf(game, world) >= 1; n += 1) {
    keepStill(game, world, 1);
  }
  assert.ok(nearestOf(game, world) < 1, where);
}

/** Puts every hunter down in one spot, on its way nowhere. */
function gatherAt(world: World, x: number, y: number): void {
  for (const body of huntersOf(world)) {
    setReal(world, body, X, x);
    setReal(world, body, Y, y);
    setReal(world, body, LEFT, 0);
  }
}

/** How many headings are between two. */
const gapOf = (one: number, other: number): number => {
  const apartBy = Math.abs(one - other);
  return Math.min(apartBy, HEADINGS - apartBy);
};

const everyGround = GAITS.flatMap((gait) =>
  PLANS.map((plan) => [gait, plan] as const),
);

describe('those who hunt the player', () => {
  it('are never long in one spot, though they are after the same one', () => {
    for (const [gait, plan] of everyGround) {
      const game = gameOf(huntingGround(gait, plan, 5));
      const share = shareInOneSpot(game, begin(game, 1), 40 * TICKS);
      assert.ok(share < 0.08, `${gait} ${plan}: ${String(share)}`);
    }
    for (const pack of PACKS) {
      for (const gait of GAITS) {
        const game = gameOf(huntingGround(gait, 'open', 6, pack));
        const share = shareInOneSpot(game, begin(game, 1), 20 * TICKS);
        assert.ok(
          share < 0.08,
          `${gait} ${pack.sides.join(' ')}: ${String(share)}`,
        );
      }
    }
  });

  it('part when they begin in the very same spot', () => {
    for (const gait of GAITS) {
      const game = gameOf(huntingGround(gait, 'open', 4));
      const world = begin(game, 1);
      gatherAt(world, 3.5, 3.5);
      keepStill(game, world, 2 * TICKS);
      for (const [one, other] of pairsOf(huntersOf(world))) {
        const far = Math.sqrt(apart(game, world, one, other));
        assert.ok(far > 0.5, `${gait}: ${String(far)}`);
      }
    }
  });

  it('get to one who keeps still, whichever side they come from', () => {
    for (const pack of PACKS) {
      for (const gait of GAITS) {
        const game = gameOf(huntingGround(gait, 'open', 1, pack));
        assertGotTo(game, begin(game, 1), `${gait} ${pack.sides.join(' ')}`);
      }
    }
  });

  it('keep off between their waves, and then all come', () => {
    const waves = { gather: 8 * TICKS, rush: 8 * TICKS };
    const pack: Pack = { ...STEADY, sides: ['corner'], waves };
    for (const gait of GAITS) {
      const game = gameOf(huntingGround(gait, 'open', 2, pack));
      const world = begin(game, 1);
      // Whoever has the player on its way to its side goes for them.
      gatherAt(world, 2.5, 2.5);
      keepStill(game, world, waves.gather - 1);
      assert.ok(nearestOf(game, world) > STEADY.pounce ** 2, gait);
      keepStill(game, world, waves.rush);
      assert.ok(farthestOf(game, world) < STEADY.pounce ** 2, gait);
    }
  });

  it('get to one who keeps still, whatever walls are in between', () => {
    for (const [gait, plan] of everyGround) {
      for (let seed = 1; seed <= 6; seed += 1) {
        const game = gameOf({ ...huntingGround(gait, plan, 3), seed });
        const world = begin(game, 1);
        const steps = stepsTo(game, world, cellOf(game, world, PLAYER));
        const canCome = huntersOf(world).some(
          (body) => (steps[cellOf(game, world, body)] ?? NO_WAY) < NO_WAY,
        );
        if (!canCome) continue;
        assertGotTo(game, world, `${gait} ${plan} ${String(seed)}`);
      }
    }
  });

  it('come from well apart, though they set off together', () => {
    for (const gait of GAITS) {
      for (const facing of [0, 8, 16, 24]) {
        const game = gameOf(huntingGround(gait, 'open', 4));
        const world = begin(game, 1);
        setMark(world, PLAYER, HEADING, facing);
        gatherAt(world, 2.5, 2.5);
        while (nearestOf(game, world) > 4) keepStill(game, world, 1);
        const ways = huntersOf(world).map((body) =>
          headingOf(...towards(game, world, PLAYER, body)),
        );
        const widest = Math.max(
          ...pairsOf(ways).map(([one, other]) => gapOf(one, other)),
        );
        assert.ok(
          widest >= HEADINGS / 8,
          `${gait} ${String(facing)}: ${ways.join(' ')}`,
        );
      }
    }
  });

  it('run from them while scared', () => {
    for (const gait of GAITS) {
      const game = gameOf(huntingGround(gait, 'open', 3));
      const world = begin(game, 1);
      while (nearestOf(game, world) > 16) keepStill(game, world, 1);
      world.whole[AT.scared] = 3 * TICKS;
      keepStill(game, world, 2 * TICKS);
      const far = nearestOf(game, world);
      assert.ok(far > 25, `${gait}: ${String(far)}`);
    }
  });
});

describe('those who run from the player', () => {
  it('get away, and not all in one spot', () => {
    for (const gait of GAITS) {
      const ground = huntingGround(gait, 'open', 4);
      const drive = { do: 'flee', whom: 0, within: 8 } as const;
      const kinds = ground.kinds.map((kind, id) =>
        id === HUNTER && kind.form === 'body' ? { ...kind, drive } : kind,
      );
      const game = gameOf({ ...ground, kinds });
      const world = begin(game, 1);
      gatherAt(world, 10.5, 9.5);
      keepStill(game, world, 3 * TICKS);
      const far = nearestOf(game, world);
      assert.ok(far > 25, `${gait}: ${String(far)}`);
      for (const [one, other] of pairsOf(huntersOf(world))) {
        const between = Math.sqrt(apart(game, world, one, other));
        assert.ok(between > 0.5, `${gait}: ${String(between)}`);
      }
    }
  });
});
