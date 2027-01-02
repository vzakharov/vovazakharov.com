import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pick } from '@/kernel/shared/lib/collections';

import { type Spot, trainsAt } from '../../line';
import { type Room, roomKey } from '../../room';
import { carriagesAt } from '../../train';
import { firstOf, isGoing, seen, sideOf } from './aboard.test-kit';
import { strideOf } from './stride';

const nearestTo = ([x, y]: Spot, rooms: readonly Room[]): number =>
  Math.min(
    ...rooms.map((room) =>
      Math.hypot(Number(room.x) + 0.5 - x, Number(room.y) + 0.5 - y),
    ),
  );

/** The strides of the last carriage of a train over its next minute, one a tenth of a second, and where it is. */
function* gone() {
  const [service, , epochMs] = firstOf(seen(isGoing));
  const carriage = service.look.carriages - 1;
  const of = { line: service.line.number, train: 0, carriage } as const;
  for (let ms = 0; ms < 60_000; ms += 100) {
    const [train] = trainsAt(service, sideOf, epochMs + ms);
    const at = carriagesAt(service, train)[carriage]?.at;
    assert.ok(at !== undefined);
    yield {
      at,
      ...pick(train, 'heading'),
      stride: strideOf(service, sideOf, of, epochMs + ms),
    };
  }
}

describe('a stride of a line', () => {
  it('is seen from by every place its train has one at', () => {
    for (const { at, stride } of gone()) {
      const { begins, past } = stride;
      const off = nearestTo(at, [begins, ...past]);
      assert.ok(off < 2, `${String(off)} rooms off`);
    }
  });

  it('is the same all along, and hands over to one it is ready for', () => {
    const all = [...gone()];
    const begun = all.filter(
      ({ stride }, nth) => stride.key !== all[nth - 1]?.stride.key,
    );
    assert.ok(begun.length > 5, `${String(begun.length)} strides`);
    const keys = new Set(begun.map(({ stride }) => stride.key));
    assert.equal(keys.size, begun.length);
    for (const [nth, { heading, stride }] of begun.entries()) {
      const before = begun[nth - 1];
      if (before?.heading !== heading) continue;
      const { past, onward } = before.stride;
      const ready = new Set([...past, ...onward].map((room) => roomKey(room)));
      for (const room of [stride.begins, ...stride.past])
        assert.ok(ready.has(roomKey(room)), roomKey(room));
    }
  });
});
