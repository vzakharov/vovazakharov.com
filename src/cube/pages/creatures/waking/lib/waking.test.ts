import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shownId } from '@/cube/shared/backend-protocol';
import { roomAt } from '@/cube/entities/world';
import { CREATURES } from '@/cube/features/creatures';

import { wakingOf } from './waking';

const ANNA = 'a'.repeat(43);

const [creature] = CREATURES;
assert.ok(creature);
const room = roomAt(creature.hangsAt ?? creature.restroom);

describe('who a creature is by', () => {
  const named = { ...creature, drawnBy: 'Foc Muqwib' };

  it('is whoever the receipt of its drawing names, whatever the code says', () => {
    assert.equal(wakingOf(named, room, { by: ANNA }).drawnBy, shownId(ANNA));
  });

  it('is whom the code names where the receipt names nobody, if it does', () => {
    assert.equal(wakingOf(named, room).drawnBy, 'Foc Muqwib');
    const unnamed = { ...creature, drawnBy: undefined };
    assert.equal(wakingOf(unnamed, room).drawnBy, undefined);
  });
});
