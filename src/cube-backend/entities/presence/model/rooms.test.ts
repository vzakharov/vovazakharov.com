import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MOVEMENT, type Presence } from '@/cube/shared/backend-protocol';

import { Rooms } from './rooms';

const west = {
  room: '3/0/0',
  u: 0.9,
  v: 0.5,
  eyeAbove: 0.32,
  yaw: 0,
  scale: 1,
};
const east = { ...west, room: '3/1/0', u: 0.1 };

function join(rooms: Rooms, id: string) {
  const events: Presence[] = [];
  return {
    events,
    ...rooms.join(id, (event) => {
      events.push(event);
    }),
  };
}

describe('live rooms', () => {
  it('shows everyone already there without old footfalls or self echoes', () => {
    const rooms = new Rooms();
    const first = join(rooms, 'first');
    const second = join(rooms, 'second');
    const late = join(rooms, 'late');
    const watch = [west.room];
    first.move({ pose: west, watch, step: 1 });
    second.move({ pose: west, watch, step: 0.4 });
    late.move({ pose: east, watch });
    assert.deepEqual(late.events, [
      { id: 'first', pose: west },
      { id: 'second', pose: west },
    ]);
    assert.deepEqual(first.events, [
      { id: 'second', pose: west, step: { strength: 0.4, count: 1 } },
    ]);
    assert.deepEqual(second.events, [{ id: 'first', pose: west }]);
    first.close();
    first.close();
    assert.deepEqual(late.events.slice(2), [{ id: 'first', pose: null }]);
  });

  it('reports a continuous crossing, a departure, or an arrival according to the view', () => {
    const rooms = new Rooms();
    const both = join(rooms, 'both');
    const before = join(rooms, 'before');
    const after = join(rooms, 'after');
    const remote = { ...east, room: '3/3/3' };
    both.move({ pose: remote, watch: [west.room, east.room] });
    before.move({ pose: remote, watch: [west.room] });
    after.move({ pose: remote, watch: [east.room] });
    const body = join(rooms, 'body');
    body.move({ pose: west });
    body.move({ pose: east, step: 1 });
    const arrived = { id: 'body', pose: east, step: { strength: 1, count: 1 } };
    assert.deepEqual(both.events, [{ id: 'body', pose: west }, arrived]);
    assert.deepEqual(before.events, [
      { id: 'body', pose: west },
      { id: 'body', pose: null },
    ]);
    assert.deepEqual(after.events, [arrived]);
    after.move({ pose: remote, watch: [] });
    body.move({ pose: east });
    assert.deepEqual(after.events, [arrived, { id: 'body', pose: null }]);
  });

  it('accepts 65-bit coordinates and rejects invalid positions and oversized subscriptions', () => {
    const last = '66/36893488147419103231/0';
    assert.ok(
      MOVEMENT.safeParse({ pose: { ...east, room: last }, watch: [last] })
        .success,
    );
    for (const room of [
      '66/36893488147419103232/0',
      '1/0/1',
      '2/01/0',
      '67/0/0',
      'x',
    ]) {
      assert.ok(!MOVEMENT.safeParse({ pose: { ...west, room } }).success);
    }
    assert.ok(!MOVEMENT.safeParse({ pose: { ...east, u: 1 } }).success);
    assert.ok(!MOVEMENT.safeParse({ pose: east, step: 2 }).success);
    assert.ok(
      !MOVEMENT.safeParse({
        pose: east,
        watch: Array.from({ length: 1025 }, () => last),
      }).success,
    );
  });
});
