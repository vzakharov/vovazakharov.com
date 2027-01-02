import assert from 'node:assert/strict';
import { afterEach, before, describe, it, mock } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { type Held, holdingOf } from '@/arcade/widgets/machine';

import {
  clockHeld,
  SAT_AT,
  worldOfSeats,
} from '@/cube/widgets/arcade-link/index.test-only';

import { machineCode } from '../../../machines';
import { watchingOf } from './arcade-watching';

const TEXT = 'gather by touch against hunters as walk in open #3';

function held(): Held {
  const holding = holdingOf(TEXT);
  assert.ok('game' in holding);
  return { ...holding, verdict: null, verdicts: new Map() };
}

/** Somebody in a room with one machine, which holds `holds`. */
function watcher(holds: () => Held | null = held) {
  const pass = clockHeld();
  const world = worldOfSeats();
  const watching = watchingOf(world.seats, holds);
  const glass = blankGlass();
  return {
    ...world,
    watching,
    /** Has `frames` go by, thirty to a second. */
    look: (frames: number): void => {
      for (let nth = 0; nth < frames; nth += 1) {
        pass(1000 / 30);
        watching.frame([{ id: SAT_AT }]);
      }
    },
    sees: (): boolean => watching.paint(SAT_AT, glass),
  };
}

const coin = (text: string) =>
  ({ seat: 'coin', machine: SAT_AT, seed: 5, text }) as const;
const press = (until: number, ...presses: number[]) =>
  ({ seat: 'press', machine: SAT_AT, presses, until }) as const;

describe('watchingOf', () => {
  before(async () => machineCode.here());

  afterEach(() => {
    mock.restoreAll();
  });

  it('has a machine taken from when its player sits down to when they leave', () => {
    const { watching, tell, sees } = watcher();
    assert.ok(!watching.isTaken(SAT_AT));
    tell({ seat: 'taken', machine: SAT_AT });
    assert.ok(watching.isTaken(SAT_AT));
    assert.ok(!sees());
    tell({ seat: 'free', machine: SAT_AT });
    assert.ok(!watching.isTaken(SAT_AT));
  });

  it('runs a play no further than it has been told of', () => {
    const { watching, tell, look, sees } = watcher();
    tell(coin(TEXT));
    look(1);
    assert.ok(sees());
    tell(press(60, 16));
    look(200);
    assert.equal(watching.playAt(SAT_AT)?.ticks(), 60);
    tell(press(66));
    look(200);
    assert.equal(watching.playAt(SAT_AT)?.ticks(), 66);
  });

  it('has a play that was told of before its game was found', () => {
    let found: Held | null = null;
    const { watching, tell, look, sees } = watcher(() => found);
    tell(coin(TEXT));
    tell(press(30, 16));
    look(5);
    assert.ok(!sees());
    found = held();
    look(200);
    assert.ok(sees());
    assert.equal(watching.playAt(SAT_AT)?.ticks(), 30);
  });

  it('shows nothing of a play of another game than the machine has here', () => {
    const { watching, tell, look, sees } = watcher();
    tell(coin('hunt by shoot #7'));
    tell(press(30));
    look(5);
    assert.ok(!sees());
    assert.ok(watching.isTaken(SAT_AT));
  });

  it('shows nothing of a play it was never told the beginning of', () => {
    const { watching, tell, look, sees } = watcher();
    tell({ seat: 'taken', machine: SAT_AT });
    tell(press(120_000, 16));
    look(5);
    assert.ok(!sees());
    tell(coin(TEXT));
    look(5);
    assert.equal(watching.playAt(SAT_AT)?.ticks(), 0);
  });

  it('forgets it all with the connection it was told over', () => {
    const { watching, tell, look, sees, comeBack } = watcher();
    tell(coin(TEXT));
    look(1);
    comeBack();
    assert.ok(!watching.isTaken(SAT_AT));
    look(1);
    assert.ok(!sees());
  });
});
