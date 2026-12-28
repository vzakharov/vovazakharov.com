import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  type Design,
  type GameRole,
  type KindId,
  type Rule,
  YOU,
} from '@/arcade/entities/game';

import { crowdedOn } from '../../machine/index.test-only';
import { bearingOf } from './bearing';

const plain = crowdedOn(24, 18);
const idOf = (role: GameRole): KindId =>
  plain.kinds.findIndex((kind) => kind.role === role);
const [quarry, foe, ground] = [idOf('quarry'), idOf('foe'), idOf('ground')];

/** The design with but one rule, of the player and a `b`, or as `rest` has it. */
const ruled = (
  b: KindId,
  does: Rule['does'],
  rest: Partial<Rule> = {},
): Design => ({
  ...plain,
  rules: [{ a: YOU, b, terms: 'any', does, why: 'physics', ...rest }],
});

describe('what a kind is to the player', () => {
  it('is themselves', () => {
    assert.equal(bearingOf(plain, YOU), 'you');
  });

  it('is harm where it ends them, whichever of the two is named first', () => {
    const met = ruled(foe, [{ do: 'end', to: 'a' }]);
    assert.equal(bearingOf(met, foe), 'harm');
    const turned = ruled(YOU, [{ do: 'end', to: 'b' }], { a: foe });
    assert.equal(bearingOf(turned, foe), 'harm');
  });

  it('is harm where it costs a life, whatever else comes of it', () => {
    const both = ruled(quarry, [{ do: 'tally' }, { do: 'cost' }]);
    assert.equal(bearingOf(both, quarry), 'harm');
  });

  it('is something to want where meeting what is sought does no harm', () => {
    const won = ruled(quarry, [{ do: 'tally' }]);
    assert.equal(bearingOf(won, quarry), 'want');
  });

  it('is neither where nothing comes of it, or where it hangs on a hue', () => {
    assert.equal(bearingOf(plain, quarry), 'else');
    const bumped = ruled(ground, [{ do: 'score', points: 1 }]);
    assert.equal(bearingOf(bumped, ground), 'else');
    const hued = ruled(quarry, [{ do: 'cost' }], { terms: 'other-hue' });
    assert.equal(bearingOf(hued, quarry), 'else');
  });
});
