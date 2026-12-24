import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { chances } from '@/cube-backend/features/simulated-player';

import { filmOf } from './film';
import { homeOn } from './home';
import { IDLE, type Input, WAYS } from './input';
import { readTake, recorder, type Take, written } from './record';
import { roundFrom, type Start, TICK_MS } from './round';

/** A moment to begin at. */
const BEGINS = Date.UTC(2026, 11, 23);

const START: Start = {
  home: homeOn(20, true, chances(5)),
  rules: { pack: 4, matchbox: 3, isHiding: true, isApart: true, isOwned: true },
  seed: 1234,
  movesFrom: BEGINS + 17,
};

/** Ticks the player stands before they start. */
const WAITED = 730;

/** A player who turns another way every so often, looks about, runs at times and strikes a match now and then. */
function wandering(seed: number): () => Input {
  const chance = chances(seed);
  const any = (): number => Math.floor(chance() * WAYS);
  let is = IDLE;
  return () => {
    const odds = chance();
    is = { ...is, strikes: odds > 0.999 };
    if (odds < 0.02) is = { ...is, go: any(), isRunning: chance() < 0.3 };
    else if (odds < 0.05) is = { ...is, look: any() };
    else if (odds < 0.055) is = { ...is, go: null, look: null };
    return is;
  };
}

const plain = (_: string, value: unknown): unknown =>
  typeof value === 'bigint' ? String(value) : value;

function played(seconds: number): { take: Take; ends: string } {
  const round = roundFrom(START);
  round.settle(Infinity);
  const record = recorder(START);
  const next = wandering(9);
  let moment = round.moment();
  for (let tick = 0; tick < WAITED; tick += 1) {
    moment = round.tick(IDLE);
    record.did(IDLE);
  }
  record.starts();
  for (let at = 0; at < 1000 * seconds; at += TICK_MS) {
    const input = next();
    moment = round.tick(input);
    record.did(input);
  }
  return { take: record.take(moment), ends: JSON.stringify(moment, plain) };
}

describe('a round written down', () => {
  const { take, ends } = played(20);
  const text = written(take);

  it('holds how long its player stood before they started', () => {
    assert.equal(take.waited, WAITED);
    assert.equal(take.tickCount, WAITED + 2000);
  });

  it('reads back as it was, its lines broken or not', () => {
    assert.deepEqual(readTake(text), take);
    assert.deepEqual(readTake(` ${text.replaceAll(/(.{40})/g, '$1\n')}`), take);
  });

  it('plays again with every avenger and the player in the same place', () => {
    const read = readTake(text);
    assert.ok(read !== null);
    const film = filmOf(read);
    assert.ok(film.run(Infinity));
    assert.equal(JSON.stringify(film.moments.at(-1), plain), ends);
    assert.ok(film.isTrue());
  });

  it('is told from one that ends elsewhere', () => {
    const film = filmOf({ ...take, ended: take.ended ^ 1 });
    film.run(Infinity);
    assert.ok(!film.isTrue());
  });

  it('is no round once cut short, or with a room there is not', () => {
    const { length } = START.home.x.toString();
    assert.equal(readTake(''), null);
    assert.equal(readTake(text.slice(0, 30)), null);
    assert.equal(readTake(text.replace('hs2.20/', 'hs2.3/')), null);
    assert.equal(
      readTake(text.replace('hs2.20/', `hs2.20/${'9'.repeat(length)}`)),
      null,
    );
  });
});
