import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { blankGlass } from '@/arcade/shared/glass';
import { type Held, holdingOf } from '@/arcade/widgets/machine';

import { clockHeld, MACHINE, worldOfSeats } from './arcade-seats.test-kit';
import { watchingOf } from './arcade-watching';

const TEXT = 'gather by touch against hunters as walk in open #3';

function held(): Held {
  const holding = holdingOf(TEXT, null);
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
        watching.frame([{ id: MACHINE }]);
      }
    },
    sees: (): boolean => watching.paint(MACHINE, glass),
  };
}

const coin = (text: string) =>
  ({ seat: 'coin', machine: MACHINE, seed: 5, text }) as const;
const press = (until: number, ...presses: number[]) =>
  ({ seat: 'press', machine: MACHINE, presses, until }) as const;

describe('watchingOf', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('has a machine taken from when its player sits down to when they leave', () => {
    const { watching, tell, sees } = watcher();
    assert.ok(!watching.isTaken(MACHINE));
    tell({ seat: 'taken', machine: MACHINE });
    assert.ok(watching.isTaken(MACHINE));
    assert.ok(!sees());
    tell({ seat: 'free', machine: MACHINE });
    assert.ok(!watching.isTaken(MACHINE));
  });

  it('runs a play no further than it has been told of', () => {
    const { watching, tell, look, sees } = watcher();
    tell(coin(TEXT));
    look(1);
    assert.ok(sees());
    tell(press(60, 16));
    look(200);
    assert.equal(watching.playAt(MACHINE)?.ticks(), 60);
    tell(press(66));
    look(200);
    assert.equal(watching.playAt(MACHINE)?.ticks(), 66);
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
    assert.equal(watching.playAt(MACHINE)?.ticks(), 30);
  });

  it('shows nothing of a play of another game than the machine has here', () => {
    const { watching, tell, look, sees } = watcher();
    tell(coin('hunt by shoot #7'));
    tell(press(30));
    look(5);
    assert.ok(!sees());
    assert.ok(watching.isTaken(MACHINE));
  });

  it('forgets it all with the connection it was told over', () => {
    const { watching, tell, look, sees, comeBack } = watcher();
    tell(coin(TEXT));
    look(1);
    comeBack();
    assert.ok(!watching.isTaken(MACHINE));
    look(1);
    assert.ok(!sees());
  });
});
