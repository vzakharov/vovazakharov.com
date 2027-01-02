import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { movementSchema, type Presence } from '@/cube/shared/backend-protocol';

import { Rooms } from './rooms';

const west = {
  room: '7/0/0',
  u: 0.9,
  v: 0.5,
  eyeAbove: 0.32,
  yaw: 0,
  scale: 1,
};
const east = { ...west, room: '7/1/0', u: 0.1 };

function join(rooms: Rooms, id: string) {
  const events: Presence[] = [];
  return {
    events,
    ...rooms.join(id, (event) => {
      if ('pose' in event) events.push(event);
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

  it('drops visual presence when a client returns to floor 6', () => {
    const rooms = new Rooms();
    const first = join(rooms, 'first');
    const second = join(rooms, 'second');
    const solo = { ...west, room: '6/0/0' };
    const watch = [west.room, solo.room];
    first.move({ pose: west, watch });
    second.move({ pose: solo, watch, step: 1 });
    assert.equal(first.events.length, 0);
    assert.equal(second.events.length, 0);
    second.move({ pose: west, watch });
    second.move({ pose: solo, watch, step: 1 });
    first.move({ pose: west, step: 1 });
    assert.deepEqual(first.events, [
      { id: 'second', pose: west },
      { id: 'second', pose: null },
    ]);
    assert.deepEqual(second.events, [
      { id: 'first', pose: west },
      { id: 'first', pose: null },
    ]);
    second.move({ pose: west, watch, step: 1 });
    assert.deepEqual(first.events.at(-1), {
      id: 'second',
      pose: west,
      step: { strength: 1, count: 3 },
    });
    assert.deepEqual(second.events.at(-1), { id: 'first', pose: west });
  });

  it('carries only live steps across 6 and 7, in both directions', () => {
    const rooms = new Rooms();
    const six = join(rooms, 'six');
    const seven = join(rooms, 'seven');
    const alsoSix = join(rooms, 'alsoSix');
    const upper = { ...west, room: '6/0/0' };
    const watch = [west.room, upper.room];
    const listen = watch;
    seven.move({ pose: west, watch, listen, step: 1 });
    six.move({ pose: upper, watch, listen });
    alsoSix.move({ pose: upper, watch, listen: [upper.room] });
    seven.move({ pose: east });
    seven.move({ pose: west });
    assert.equal(six.events.length, 0);
    assert.equal(seven.events.length, 0);
    seven.move({ pose: west, step: 0.4 });
    six.move({ pose: upper, step: 0.8 });
    assert.deepEqual(six.events, [
      { id: 'seven', pose: west, step: { strength: 0.4, count: 2 } },
    ]);
    assert.deepEqual(seven.events, [
      { id: 'six', pose: upper, step: { strength: 0.8, count: 1 } },
    ]);
    assert.equal(alsoSix.events.length, 0);
    six.close();
    seven.move({ pose: west, step: 1 });
    assert.equal(six.events.length, 1);
    assert.equal(seven.events.length, 1);
  });

  it('never sends a second step for a watched room and drops distant listeners', () => {
    const rooms = new Rooms();
    const above = join(rooms, 'above');
    const below = join(rooms, 'below');
    const lower = { ...west, room: '8/0/0' };
    above.move({ pose: west, watch: [lower.room], listen: [lower.room] });
    below.move({ pose: lower, step: 1 });
    assert.equal(above.events.length, 1);
    above.move({
      pose: { ...west, room: '6/0/0' },
      watch: [],
      listen: [lower.room],
    });
    below.move({ pose: lower, step: 1 });
    assert.equal(above.events.length, 2);
    assert.equal(above.events.at(-1)?.pose, null);
  });

  it('reports a continuous crossing, a departure, or an arrival according to the view', () => {
    const rooms = new Rooms();
    const both = join(rooms, 'both');
    const before = join(rooms, 'before');
    const after = join(rooms, 'after');
    const remote = { ...east, room: '7/3/3' };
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

  it('shows a being on every floor, where players do not see each other', () => {
    const rooms = new Rooms();
    const solo = { ...west, room: '3/0/0' };
    const other = join(rooms, 'other');
    const viewer = join(rooms, 'viewer');
    other.move({ pose: solo });
    viewer.move({ pose: solo, watch: [solo.room] });
    const lit = { state: 'lit', since: 5 } as const;
    rooms.show({ id: 'being', pose: solo, being: lit });
    assert.deepEqual(viewer.events, [{ id: 'being', pose: solo, being: lit }]);
    assert.ok(rooms.watched(solo.room));
    const late = join(rooms, 'late');
    late.move({ pose: solo, watch: [solo.room] });
    assert.deepEqual(late.events, viewer.events);
    rooms.show({ id: 'being', pose: null });
    assert.deepEqual(viewer.events.at(-1), { id: 'being', pose: null });
    viewer.close();
    late.close();
    // One who stands there hears it, though they watch no room.
    assert.ok(rooms.watched(solo.room));
    other.close();
    assert.ok(!rooms.watched(solo.room));
  });

  it('tells whoever a scream carries to of a being, walls or not', () => {
    const rooms = new Rooms();
    const near = join(rooms, 'near');
    const far = join(rooms, 'far');
    const below = join(rooms, 'below');
    const ashore = join(rooms, 'ashore');
    near.move({ pose: { ...west, room: '5/14/0' }, watch: [] });
    far.move({ pose: { ...west, room: '5/11/11' }, watch: [] });
    below.move({ pose: { ...west, room: '6/0/0' }, watch: [] });
    ashore.move({ pose: { ...west, room: '5/0/0' }, watch: [], ashore: true });
    const being = { state: 'lit', since: 5 } as const;
    const lit = { id: 'being', pose: { ...west, room: '5/0/0' }, being };
    rooms.show(lit);
    assert.deepEqual(near.events, [lit]);
    for (const { events } of [far, below, ashore]) assert.deepEqual(events, []);
    assert.ok(rooms.watched('5/28/0'));
    assert.ok(!rooms.seen('5/28/0'), 'heard alone');
    assert.ok(!rooms.watched('5/29/0'));

    // It walks up to one and away from the other, and one follows it.
    const on = { ...lit, pose: { ...west, room: '5/0/11' } };
    rooms.show(on);
    assert.deepEqual(near.events.at(-1), { id: 'being', pose: null });
    assert.deepEqual(far.events, [on]);
    near.move({ pose: { ...west, room: '5/9/6' } });
    assert.deepEqual(near.events.at(-1), on);
    near.move({ pose: { ...west, room: '5/30/6' } });
    assert.deepEqual(near.events.slice(2), [on, { id: 'being', pose: null }]);
  });

  it('tells whoever films a room of the beings in it, and of no player', () => {
    const rooms = new Rooms();
    const { events, move, film } = join(rooms, 'films');
    const lit = { state: 'lit', since: 5 } as const;
    const being = { id: 'being', pose: west, being: lit };
    const player = join(rooms, 'player');
    player.move({ pose: west });
    rooms.show(being);
    // With no body anywhere, as from the menu before a walk.
    film({ film: [west.room, east.room] });
    assert.deepEqual(events, [being]);
    // Nobody is left there to hear it.
    player.close();
    assert.ok(rooms.watched(east.room));
    assert.ok(!rooms.seen(west.room), 'no eye is on it');
    // The body moves on without the pictures changing.
    move({ pose: { ...west, room: '9/200/200' }, watch: [] });
    const on = { ...being, pose: east };
    rooms.show(on);
    assert.deepEqual(events, [being, on]);
    film({ film: [] });
    assert.deepEqual(events.at(-1), { id: 'being', pose: null });
    assert.ok(!rooms.watched(east.room));
  });

  it('keeps the eye of a body taken out of its room', () => {
    const rooms = new Rooms();
    const dead = join(rooms, 'dead');
    const watcher = join(rooms, 'watcher');
    const watch = [west.room];
    dead.move({ pose: west, watch });
    watcher.move({ pose: west, watch });
    dead.leave();
    assert.deepEqual(watcher.events.at(-1), { id: 'dead', pose: null });
    watcher.move({ pose: { ...west, u: 0.2 } });
    assert.deepEqual(dead.events.at(-1), {
      id: 'watcher',
      pose: { ...west, u: 0.2 },
    });
  });

  it('tells the badge of a body to who sees it, and not to who hears it', () => {
    const rooms = new Rooms();
    const [body, sees, hears] = ['body', 'sees', 'hears'].map((id) =>
      join(rooms, id),
    );
    assert.ok(body && sees && hears);
    sees.move({ pose: west, watch: [west.room] });
    const above = { ...west, room: '6/0/0' };
    hears.move({ pose: above, watch: [], listen: [west.room] });
    body.move({ pose: west });
    body.wear('Mey Buzbof');
    body.wear('Mey Buzbof');
    const step = { strength: 1, count: 1 };
    body.move({ pose: west, step: 1 });
    body.wear(null);
    const worn = { id: 'body', pose: west, badge: 'Mey Buzbof' };
    assert.deepEqual(sees.events, [
      { id: 'body', pose: west },
      worn,
      { ...worn, step },
      { id: 'body', pose: west },
    ]);
    assert.deepEqual(hears.events, [{ id: 'body', pose: west, step }]);
    // Put on out of sight, it is there with the body.
    body.leave();
    body.wear('Mey Buzbof');
    body.move({ pose: west });
    assert.deepEqual(sees.events.slice(4), [{ id: 'body', pose: null }, worn]);
  });

  it('tells of a struck match to who sees the body, whenever they come, and not to who hears it', () => {
    const rooms = new Rooms();
    const [body, sees, hears, late] = ['body', 'sees', 'hears', 'late'].map(
      (id) => join(rooms, id),
    );
    assert.ok(body && sees && hears && late);
    const watch = [west.room];
    sees.move({ pose: west, watch });
    const above = { ...west, room: '6/0/0' };
    hears.move({ pose: above, watch: [], listen: watch });
    body.wear('Mey Buzbof');
    body.move({ pose: west });
    body.strike(1000);
    body.move({ pose: west, step: 1 });
    const lit = { id: 'body', pose: west, badge: 'Mey Buzbof', struck: 1000 };
    const step = { strength: 1, count: 1 };
    assert.deepEqual(sees.events.slice(1), [lit, { ...lit, step }]);
    assert.deepEqual(hears.events, [{ id: 'body', pose: west, step }]);
    late.move({ pose: east, watch });
    assert.deepEqual(late.events.at(-1), lit);
    // Whoever the body is next has struck nothing.
    body.wear(null);
    assert.deepEqual(sees.events.at(-1), { id: 'body', pose: west });
  });

  it('accepts 65-bit coordinates and rejects invalid positions and oversized subscriptions', () => {
    const last = '66/36893488147419103231/0';
    assert.ok(
      movementSchema.safeParse({ pose: { ...east, room: last }, watch: [last] })
        .success,
    );
    for (const room of [
      '66/36893488147419103232/0',
      '1/0/1',
      '2/01/0',
      '67/0/0',
      'x',
    ]) {
      assert.ok(!movementSchema.safeParse({ pose: { ...west, room } }).success);
    }
    assert.ok(!movementSchema.safeParse({ pose: { ...east, u: 1 } }).success);
    assert.ok(!movementSchema.safeParse({ pose: east, step: 2 }).success);
    assert.ok(
      !movementSchema.safeParse({
        pose: east,
        listen: Array.from({ length: 257 }, () => last),
      }).success,
    );
    assert.ok(
      !movementSchema.safeParse({
        pose: east,
        watch: Array.from({ length: 1025 }, () => last),
      }).success,
    );
  });
});
