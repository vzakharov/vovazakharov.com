import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SHUT_AT } from '../config/settings';
import { sure } from './chance';
import { frameOf } from './frame';
import { newRace } from './race';
import type { Race } from './race-state';
import { isShut, leaving, neuronAt, waysFrom } from './track';

/** A neuron of the first layer with more than one way out, and where they lead. */
function fork(race: Race) {
  const column = 1;
  const source = sure(
    race.net.layers[0]?.findIndex(
      (_, i) => leaving(race, column, i).length > 1,
    ),
  );
  const targets = leaving(race, column, source).map(({ target }) => target);
  return { column, source, targets };
}

const wear = (race: Race, column: number, i: number, worn: number) => {
  sure(neuronAt(race, column, i)).worn = worn;
};

const aNewRace = () => newRace(frameOf(1280, 800, 150, 560), '1');

describe('a shut neuron', () => {
  it('is no way for a racer while another is open', () => {
    const race = aNewRace();
    const { column, source, targets } = fork(race);
    const [worn] = targets;
    wear(race, column + 1, sure(worn), SHUT_AT);

    assert.ok(isShut(race, column + 1, sure(worn)));
    assert.deepEqual(
      waysFrom(race, column, source).map(({ target }) => target),
      targets.slice(1),
    );
  });

  it('stays open where it is the least worn way out of a neuron', () => {
    const race = aNewRace();
    const { column, source, targets } = fork(race);
    for (const [k, target] of targets.entries()) {
      wear(race, column + 1, target, SHUT_AT + k);
    }

    assert.deepEqual(
      waysFrom(race, column, source).map(({ target }) => target),
      targets.slice(0, 1),
    );
  });
});
